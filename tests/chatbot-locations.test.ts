import { NextRequest } from "next/server"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

type SuggestionsRoute = typeof import("../app/api/chatbot/suggestions/[location]/route")

let getSuggestions: SuggestionsRoute["GET"]

beforeAll(async () => {
  vi.stubEnv("GOOGLE_AI_API_KEY", "")
  getSuggestions = (await import("../app/api/chatbot/suggestions/[location]/route")).GET
})

afterAll(() => {
  vi.unstubAllEnvs()
})

describe("chatbot location-aware suggestions", () => {
  it.each([
    ["north", "Delhi", 178],
    ["east", "Kolkata", 165],
    ["west", "Mumbai", 142],
    ["south", "Chennai", 118],
    ["northeast", "Guwahati", 191],
  ])("returns location-specific guidance for %s India (%s)", async (_region, city, aqi) => {
    const response = await getSuggestions(
      new NextRequest(`http://localhost/api/chatbot/suggestions/${city}?aqi=${aqi}`),
      { params: { location: city } },
    )
    const result = await response.json()

    expect(response.status).toBe(200)
    expect(result.status).toBe("success")
    expect(result.data.suggestions).toContain(city)
    expect(result.data.suggestions).toContain(`AQI: ${aqi}`)
  })
})
