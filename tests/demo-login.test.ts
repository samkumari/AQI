import { NextRequest } from "next/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import { POST as login } from "../app/api/auth/login/route"
import { issueSession, userCollection } from "@/lib/server/auth"

vi.mock("@/lib/server/auth", () => ({
  DEMO_ACCOUNT_EMAIL: "demo@gmail.com",
  DEMO_ACCOUNT_ID: { toHexString: () => "000000000000000000000001" },
  isDemoModeEnabled: vi.fn(() => process.env.DEMO_MODE === "true"
    && (process.env.DEMO_ACCOUNT_PASSWORD?.length || 0) >= 16),
  issueSession: vi.fn(),
  userCollection: vi.fn(),
  verifyDemoPassword: vi.fn((password: string) => password === process.env.DEMO_ACCOUNT_PASSWORD),
  verifyPassword: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

function request(email: string, password: string) {
  return new NextRequest("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
}

describe("showcase demo login", () => {
  it("issues an isolated demo session for the configured password without querying MongoDB", async () => {
    vi.stubEnv("DEMO_MODE", "true")
    vi.stubEnv("DEMO_ACCOUNT_PASSWORD", "a-strong-showcase-password")

    const response = await login(request("demo@gmail.com", "a-strong-showcase-password"))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      user: { name: "Demo User", email: "demo@gmail.com", isDemo: true },
    })
    expect(issueSession).toHaveBeenCalledOnce()
    expect(userCollection).not.toHaveBeenCalled()
  })

  it("rejects incorrect demo credentials without querying MongoDB", async () => {
    vi.stubEnv("DEMO_MODE", "true")
    vi.stubEnv("DEMO_ACCOUNT_PASSWORD", "a-strong-showcase-password")

    const response = await login(request("demo@gmail.com", "wrong-password"))

    expect(response.status).toBe(401)
    expect(issueSession).not.toHaveBeenCalled()
    expect(userCollection).not.toHaveBeenCalled()
  })

  it("keeps demo login disabled unless an adequately long secret is configured", async () => {
    vi.stubEnv("DEMO_MODE", "true")
    vi.stubEnv("DEMO_ACCOUNT_PASSWORD", "123")

    const response = await login(request("demo@gmail.com", "123"))

    expect(response.status).toBe(403)
    expect(issueSession).not.toHaveBeenCalled()
    expect(userCollection).not.toHaveBeenCalled()
  })
})
