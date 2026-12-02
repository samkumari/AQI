export type GeminiContent = {
  role?: "user" | "model"
  parts: Array<{ text: string }>
}

type GeminiOptions = {
  contents: GeminiContent[]
  systemInstruction?: string
  temperature?: number
  maxOutputTokens: number
}

const defaultModel = "gemini-3.8-flash"
const fallbackModel = "gemini-3.5-flash-lite"
const requestTimeoutMs = 12_000

async function requestModelText(
  model: string,
  apiKey: string,
  contents: GeminiContent[],
  systemInstruction: string | undefined,
  temperature: number,
  maxOutputTokens: number,
): Promise<{ text: string | null; retryWithFallback: boolean }> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        ...(systemInstruction ? { system_instruction: { parts: [{ text: systemInstruction }] } } : {}),
        contents,
        generationConfig: { temperature, maxOutputTokens },
      }),
      signal: AbortSignal.timeout(requestTimeoutMs),
    },
  )

  if (!response.ok) {
    let providerMessage = ""
    try {
      const body = await response.json()
      providerMessage = typeof body.error?.message === "string" ? body.error.message.slice(0, 200) : ""
    } catch {
      providerMessage = ""
    }
    console.error(`Gemini ${model} returned HTTP ${response.status}${providerMessage ? `: ${providerMessage}` : "."}`)
    return { text: null, retryWithFallback: response.status === 404 || response.status === 429 || response.status >= 500 }
  }

  const result = await response.json()
  const text = result.candidates?.[0]?.content?.parts
    ?.map((part: { text?: unknown }) => typeof part.text === "string" ? part.text : "")
    .join("")
    .trim()
  return { text: text || null, retryWithFallback: !text }
}

export async function generateGeminiText({
  contents,
  systemInstruction,
  temperature = 0.7,
  maxOutputTokens,
}: GeminiOptions): Promise<string | null> {
  const apiKey = process.env.GOOGLE_AI_API_KEY
  if (!apiKey) return null

  const configuredModel = process.env.GOOGLE_AI_MODEL?.trim() || defaultModel
  if (!/^[a-zA-Z0-9._-]+$/.test(configuredModel)) {
    console.error("Gemini model configuration is invalid.")
    return null
  }

  const models = Array.from(new Set([configuredModel, fallbackModel]))
  for (const [index, model] of models.entries()) {
    try {
      const result = await requestModelText(model, apiKey, contents, systemInstruction, temperature, maxOutputTokens)
      if (result.text) return result.text
      if (!result.retryWithFallback || index === models.length - 1) return null
    } catch (error) {
      console.error(`Gemini ${model} request failed:`, error instanceof Error ? error.name : "UnknownError")
      if (index === models.length - 1) return null
    }
  }
  return null
}
