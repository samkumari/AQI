import { NextResponse, type NextRequest } from "next/server"
import { getAuthenticatedUser, userCollection } from "@/lib/server/auth"

export const runtime = "nodejs"

function isValidSavedLocations(value: unknown): value is string[] {
  return Array.isArray(value)
    && value.length <= 12
    && value.every((location: unknown) =>
      typeof location === "string" && Boolean(location.trim()) && location.trim().length <= 100,
    )
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ message: "Authentication required." }, { status: 401 })
    return NextResponse.json({
      preferredLanguage: user.preferredLanguage || "auto",
      healthPreferences: user.healthPreferences || "",
      savedLocations: user.savedLocations || [],
      isDemo: user.isDemo === true,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load preferences."
    return NextResponse.json({ message }, { status: message.includes("not configured") || message.includes("MongoDB") ? 503 : 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ message: "Authentication required." }, { status: 401 })
    if (user.isDemo) {
      return NextResponse.json({ message: "Demo profile settings are saved in this browser only." }, { status: 409 })
    }
    const body = await request.json()
    const language = body.preferredLanguage
    const preferences = body.healthPreferences
    const locations: unknown = body.savedLocations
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
    if (locations !== undefined && !isValidSavedLocations(locations)) {
      return NextResponse.json({ message: "Save up to 12 valid locations, each 100 characters or fewer." }, { status: 400 })
    }

    const update: Record<string, string | string[]> = {}
    if (language !== undefined) update.preferredLanguage = language
    if (preferences !== undefined) update.healthPreferences = preferences.trim()
    if (locations !== undefined) {
      const uniqueLocations = new Map<string, string>()
      for (const location of locations) uniqueLocations.set(location.trim().toLocaleLowerCase(), location.trim())
      update.savedLocations = Array.from(uniqueLocations.values())
    }
    await (await userCollection()).updateOne({ _id: user._id }, { $set: update })
    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save preferences."
    return NextResponse.json({ message }, { status: message.includes("not configured") || message.includes("MongoDB") ? 503 : 500 })
  }
}
