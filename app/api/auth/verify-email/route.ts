import { NextResponse } from "next/server"
import { issueSession, matchesVerificationCode, userCollection } from "@/lib/server/auth"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    const code = typeof body.code === "string" ? body.code.trim() : ""
    if (!email || !/^\d{6}$/.test(code)) {
      return NextResponse.json({ message: "Enter the email address and six-digit verification code." }, { status: 400 })
    }

    const users = await userCollection()
    const user = await users.findOne({
      email,
      emailVerifiedAt: { $exists: false },
      verificationExpiresAt: { $gt: new Date() },
      verificationAttempts: { $lt: 5 },
    })
    if (!user?.verificationCodeHash || !matchesVerificationCode(code, user.verificationCodeHash)) {
      if (user) await users.updateOne({ _id: user._id }, { $inc: { verificationAttempts: 1 } })
      return NextResponse.json({ message: "That code is invalid or expired. Request a new verification email and try again." }, { status: 400 })
    }

    await users.updateOne(
      { _id: user._id, verificationCodeHash: user.verificationCodeHash },
      {
        $set: { emailVerifiedAt: new Date() },
        $unset: { verificationCodeHash: "", verificationExpiresAt: "", verificationAttempts: "" },
      },
    )

    const response = NextResponse.json({
      user: { name: `${user.firstName} ${user.lastName}`, email: user.email },
    })
    issueSession(response, user._id)
    return response
  } catch (error) {
    console.error("Email verification failed:", error)
    const message = error instanceof Error ? error.message : "Email verification failed."
    const status = message.includes("not configured") || message.includes("AUTH_SESSION_SECRET") || message.includes("MongoDB") ? 503 : 500
    return NextResponse.json({ message }, { status })
  }
}
