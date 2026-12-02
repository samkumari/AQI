import { afterEach, describe, expect, it, vi } from "vitest"
import { generateGeminiText } from "../lib/server/gemini"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("Gemini client", () => {
  it("uses the current stable default model and joins response text parts", async () => {
    vi.stubEnv("GOOGLE_AI_API_KEY", "test-key")
    vi.stubEnv("GOOGLE_AI_MODEL", "")
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ candidates: [{ content: { parts: [{ text: "Air " }, { text: "quality" }] } }] }),
    )
    vi.stubGlobal("fetch", fetchMock)

    await expect(generateGeminiText({
      contents: [{ role: "user", parts: [{ text: "Explain AQI" }] }],
      maxOutputTokens: 100,
    })).resolves.toBe("Air quality")

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toContain("/models/gemini-3.8-flash:generateContent")
    expect(options.headers["x-goog-api-key"]).toBe("test-key")
  })

  it("honors a configured model and tries the fallback model after an outage", async () => {
    vi.stubEnv("GOOGLE_AI_API_KEY", "test-key")
    vi.stubEnv("GOOGLE_AI_MODEL", "gemini-test-model")
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 503 }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(generateGeminiText({
      contents: [{ role: "user", parts: [{ text: "Explain AQI" }] }],
      maxOutputTokens: 100,
    })).resolves.toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0][0]).toContain("/models/gemini-test-model:generateContent")
    expect(fetchMock.mock.calls[1][0]).toContain("/models/gemini-3.5-flash-lite:generateContent")
  })

  it("uses the fallback model when the primary model is unavailable", async () => {
    vi.stubEnv("GOOGLE_AI_API_KEY", "test-key")
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({
        candidates: [{ content: { parts: [{ text: "Fallback response" }] } }],
      }))
    vi.stubGlobal("fetch", fetchMock)

    await expect(generateGeminiText({
      contents: [{ role: "user", parts: [{ text: "Explain AQI" }] }],
      maxOutputTokens: 100,
    })).resolves.toBe("Fallback response")
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("does not make a provider request when the API key is missing", async () => {
    vi.stubEnv("GOOGLE_AI_API_KEY", "")
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    await expect(generateGeminiText({
      contents: [{ role: "user", parts: [{ text: "Explain AQI" }] }],
      maxOutputTokens: 100,
    })).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
