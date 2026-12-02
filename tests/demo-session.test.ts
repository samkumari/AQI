import { NextRequest, NextResponse } from "next/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { DEMO_ACCOUNT_ID, getAuthenticatedUser, issueSession } from "../lib/server/auth"
import { getDatabase } from "../lib/server/database"

vi.mock("../lib/server/database", () => ({
  getDatabase: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("showcase demo session", () => {
  it("resolves its synthetic user without reading the users collection", async () => {
    vi.stubEnv("AUTH_SESSION_SECRET", "test-session-secret-with-more-than-32-characters")
    vi.stubEnv("DEMO_MODE", "true")
    vi.stubEnv("DEMO_ACCOUNT_PASSWORD", "a-strong-showcase-password")

    const response = NextResponse.json({})
    issueSession(response, DEMO_ACCOUNT_ID)
    const token = response.cookies.get("aqi_session")?.value
    expect(token).toBeTruthy()

    const request = new NextRequest("http://localhost/api/auth/me", {
      headers: { cookie: `aqi_session=${token}` },
    })
    const user = await getAuthenticatedUser(request)

    expect(user?.email).toBe("demo@gmail.com")
    expect(user?.isDemo).toBe(true)
    expect(getDatabase).not.toHaveBeenCalled()
  })

  it("rejects demo sessions when demo mode is disabled", async () => {
    vi.stubEnv("AUTH_SESSION_SECRET", "test-session-secret-with-more-than-32-characters")
    vi.stubEnv("DEMO_MODE", "false")

    const response = NextResponse.json({})
    issueSession(response, DEMO_ACCOUNT_ID)
    const token = response.cookies.get("aqi_session")?.value
    const request = new NextRequest("http://localhost/api/auth/me", {
      headers: { cookie: `aqi_session=${token}` },
    })

    await expect(getAuthenticatedUser(request)).resolves.toBeNull()
    expect(getDatabase).not.toHaveBeenCalled()
  })
})
