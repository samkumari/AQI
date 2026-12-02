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
const requestTimeoutMs = 12_000

export async function generateGeminiText({
  contents,
  systemInstruction,
  temperature = 0.7,
  maxOutputTokens,
}: GeminiOptions): Promise<string | null> {
  const apiKey = process.env.GOOGLE_AI_API_KEY
  if (!apiKey) return null

  const model = process.env.GOOGLE_AI_MODEL?.trim() || defaultModel
  if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
    console.error("Gemini model configuration is invalid.")
    return null
  }

  try {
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
      console.error(`Gemini generation failed with HTTP ${response.status}.`)
      return null
    }

    const result = await response.json()
    const text = result.candidates?.[0]?.content?.parts
      ?.map((part: { text?: unknown }) => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim()
    return text || null
  } catch (error) {
    console.error("Gemini request failed:", error instanceof Error ? error.name : "UnknownError")
    return null
  }
}
