import { NextResponse, type NextRequest } from "next/server"
import { ObjectId } from "mongodb"
import { getAuthenticatedUser } from "@/lib/server/auth"
import { getChatCollection } from "@/lib/server/database"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    if (!user) return NextResponse.json({ messages: [] })
    if (user.isDemo) return NextResponse.json({ messages: [], isDemo: true })

    const messages = await (await getChatCollection())
      .find({ userId: new ObjectId(user._id) }, { projection: { role: 1, content: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .limit(40)
      .toArray()

    return NextResponse.json({
      messages: messages.reverse().map((message) => ({
        role: message.role,
        content: message.content,
        timestamp: message.createdAt,
      })),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load chat history."
    return NextResponse.json({ message }, { status: message.includes("not configured") || message.includes("MongoDB") ? 503 : 500 })
  }
}
