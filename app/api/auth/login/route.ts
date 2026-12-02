import { NextResponse } from "next/server"
import {
  DEMO_ACCOUNT_EMAIL,
  DEMO_ACCOUNT_ID,
  isDemoModeEnabled,
  issueSession,
  userCollection,
  verifyDemoPassword,
  verifyPassword,
} from "@/lib/server/auth"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    const password = typeof body.password === "string" ? body.password : ""
    if (!email || !password) {
      return NextResponse.json({ message: "Enter your email and password." }, { status: 400 })
    }

    if (email === DEMO_ACCOUNT_EMAIL) {
      if (!isDemoModeEnabled()) {
        return NextResponse.json({ message: "The demo account is currently disabled." }, { status: 403 })
      }
      if (!verifyDemoPassword(password)) {
        return NextResponse.json({ message: "Invalid email or password." }, { status: 401 })
      }
      const response = NextResponse.json({
        user: { name: "Demo User", email: DEMO_ACCOUNT_EMAIL, isDemo: true },
      })
      issueSession(response, DEMO_ACCOUNT_ID)
      return response
    }

    const user = await (await userCollection()).findOne({ email })
    if (!user || !(await verifyPassword(password, user.passwordSalt, user.passwordHash))) {
      return NextResponse.json({ message: "Invalid email or password." }, { status: 401 })
    }
    if (!user.emailVerifiedAt) {
      return NextResponse.json({ message: "Verify your email before signing in." }, { status: 403 })
    }

    const response = NextResponse.json({ user: { name: `${user.firstName} ${user.lastName}`, email: user.email } })
    issueSession(response, user._id)
    return response
  } catch (error) {
    console.error("Sign in failed:", error)
    const message = error instanceof Error ? error.message : "Sign in failed."
    const status = message.includes("not configured") || message.includes("AUTH_SESSION_SECRET") || message.includes("MongoDB") ? 503 : 500
    return NextResponse.json({ message }, { status })
  }
}
