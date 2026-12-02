import { randomInt } from "node:crypto"
import { ObjectId } from "mongodb"
import { NextResponse } from "next/server"
import { DEMO_ACCOUNT_EMAIL, hashPassword, hashVerificationCode, userCollection } from "@/lib/server/auth"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const firstName = typeof body.firstName === "string" ? body.firstName.trim().slice(0, 80) : ""
    const lastName = typeof body.lastName === "string" ? body.lastName.trim().slice(0, 80) : ""
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    const organization = typeof body.organization === "string" ? body.organization.trim().slice(0, 120) : ""
    const password = typeof body.password === "string" ? body.password : ""

    if (body.agreeToTerms !== true) {
      return NextResponse.json({ message: "Please agree to the terms and privacy policy." }, { status: 400 })
    }
    if (email === DEMO_ACCOUNT_EMAIL) {
      return NextResponse.json({ message: "This email is reserved for the showcase demo account." }, { status: 409 })
    }
    if (!firstName || !lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
      return NextResponse.json({ message: "Enter a valid email, your name, and a password between 8 and 128 characters." }, { status: 400 })
    }
    if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
      return NextResponse.json({ message: "Email verification is not configured. Set RESEND_API_KEY and EMAIL_FROM." }, { status: 503 })
    }

    const users = await userCollection()
    const existing = await users.findOne({ email })
    if (existing?.emailVerifiedAt) {
      return NextResponse.json({ message: "An account with this email already exists. Sign in instead." }, { status: 409 })
    }

    const verificationCode = randomInt(100000, 1000000).toString()
    const now = new Date()
    const passwordData = await hashPassword(password)
    const userId = existing?._id

    if (userId) {
      await users.updateOne(
        { _id: userId },
        {
          $set: {
            firstName,
            lastName,
            organization,
            ...{ passwordHash: passwordData.hash, passwordSalt: passwordData.salt },
            verificationCodeHash: hashVerificationCode(verificationCode),
            verificationExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),
            verificationAttempts: 0,
          },
        },
      )
    } else {
      await users.insertOne({
        _id: new ObjectId(),
        email,
        firstName,
        lastName,
        organization,
        passwordHash: passwordData.hash,
        passwordSalt: passwordData.salt,
        verificationCodeHash: hashVerificationCode(verificationCode),
        verificationExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),
        verificationAttempts: 0,
        preferredLanguage: "auto",
        healthPreferences: "",
        createdAt: now,
      })
    }

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [email],
        subject: "Verify your AQI Monitor account",
        text: `Your AQI Monitor verification code is ${verificationCode}. It expires in 10 minutes.`,
      }),
    })

    if (!emailResponse.ok) {
      console.error("Verification email provider returned", emailResponse.status)
      return NextResponse.json({ message: "We couldn't send your verification email. Please try again later." }, { status: 502 })
    }

    return NextResponse.json({ message: "Verification code sent. Check your email and enter the code to activate your account." }, { status: 201 })
  } catch (error) {
    console.error("Account registration failed:", error)
    const message = error instanceof Error ? error.message : "Account registration failed."
    const status = message.includes("not configured") || message.includes("AUTH_SESSION_SECRET") || message.includes("MongoDB") ? 503 : 500
    return NextResponse.json({ message }, { status })
  }
}
