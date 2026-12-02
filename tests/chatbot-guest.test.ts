import { NextRequest } from "next/server"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { GET as getHistory } from "../app/api/chatbot/history/route"
import { POST as postMessage } from "../app/api/chatbot/message/route"
import { getChatCollection, getDatabase } from "@/lib/server/database"

vi.mock("@/lib/server/auth", () => ({
  getAuthenticatedUser: vi.fn().mockResolvedValue(null),
}))

vi.mock("@/lib/server/database", () => ({
  getChatCollection: vi.fn(),
  getDatabase: vi.fn(),
}))

beforeAll(() => {
  vi.stubEnv("GOOGLE_AI_API_KEY", "")
})

afterAll(() => {
  vi.unstubAllEnvs()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.stubEnv("GOOGLE_AI_API_KEY", "")
})

describe("guest chatbot", () => {
  it("returns an empty history without requiring sign-in", async () => {
    const response = await getHistory(new NextRequest("http://localhost/api/chatbot/history"))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ messages: [] })
  })

  it("answers guest messages using current air-quality context without database access", async () => {
    const response = await postMessage(new NextRequest("http://localhost/api/chatbot/message", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.201",
      },
      body: JSON.stringify({
        message: "Can I exercise outdoors?",
        location: "Delhi",
        aqi: 120,
      }),
    }))
    const result = await response.json()

    expect(response.status).toBe(200)
    expect(result.status).toBe("success")
    expect(result.data.response).toContain("120")
    expect(result.data.response).toContain("Delhi")
    expect(getChatCollection).not.toHaveBeenCalled()
    expect(getDatabase).not.toHaveBeenCalled()
  })

  it("falls back to air-quality guidance when Gemini is unavailable", async () => {
    vi.stubEnv("GOOGLE_AI_API_KEY", "test-key")
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
    const response = await postMessage(new NextRequest("http://localhost/api/chatbot/message", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.203",
      },
      body: JSON.stringify({
        message: "Can I exercise outdoors?",
        location: "Delhi",
        aqi: 120,
      }),
    }))
    const result = await response.json()

    expect(response.status).toBe(200)
    expect(result.status).toBe("success")
    expect(result.data.response).toContain("AI service is temporarily unavailable")
    expect(result.data.response).toContain("120")
    expect(result.data.response).toContain("Delhi")
  })

  it("limits repeated guest messages from the same IP", async () => {
    const ip = "203.0.113.202"
    const makeRequest = () => new NextRequest("http://localhost/api/chatbot/message", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify({ message: "What is AQI?" }),
    })

    for (let count = 0; count < 12; count += 1) {
      expect((await postMessage(makeRequest())).status).toBe(200)
    }

    const limitedResponse = await postMessage(makeRequest())
    expect(limitedResponse.status).toBe(429)
    expect(limitedResponse.headers.get("Retry-After")).toBeTruthy()
  })
})
