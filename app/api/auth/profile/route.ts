import { NextResponse, type NextRequest } from "next/server"
import { getAuthenticatedUser, userCollection } from "@/lib/server/auth"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ message: "Authentication required." }, { status: 401 })
    return NextResponse.json({
      preferredLanguage: user.preferredLanguage || "auto",
      healthPreferences: user.healthPreferences || "",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load preferences."
    return NextResponse.json({ message }, { status: message.includes("not configured") ? 503 : 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ message: "Authentication required." }, { status: 401 })
    const body = await request.json()
    const language = body.preferredLanguage
    const preferences = body.healthPreferences
    const supportedLanguages = [
      "auto", "en", "hi", "te", "ta", "kn", "ml", "mr", "bn", "gu", "pa", "or", "ur",
      "as", "brx", "doi", "kok", "ks", "mai", "mni", "sa", "sat", "sd",
    ]
    if (language !== undefined && !supportedLanguages.includes(language)) {
      return NextResponse.json({ message: "Choose a supported language." }, { status: 400 })
    }
    if (preferences !== undefined && (typeof preferences !== "string" || preferences.length > 500)) {
      return NextResponse.json({ message: "Health preferences must be 500 characters or fewer." }, { status: 400 })
    }

    const update: Record<string, string> = {}
    if (language !== undefined) update.preferredLanguage = language
    if (preferences !== undefined) update.healthPreferences = preferences.trim()
    await (await userCollection()).updateOne({ _id: user._id }, { $set: update })
    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save preferences."
    return NextResponse.json({ message }, { status: message.includes("not configured") ? 503 : 500 })
  }
}
