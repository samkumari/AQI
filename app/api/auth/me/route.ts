import { NextResponse, type NextRequest } from "next/server"
import { getAuthenticatedUser } from "@/lib/server/auth"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ message: "Authentication required." }, { status: 401 })
    return NextResponse.json({
      user: { name: `${user.firstName} ${user.lastName}`, email: user.email, isDemo: user.isDemo === true },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to check the session."
    const status = message.includes("not configured") || message.includes("AUTH_SESSION_SECRET") || message.includes("MongoDB") ? 503 : 500
    return NextResponse.json({ message }, { status })
  }
}
