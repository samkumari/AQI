import { type NextRequest, NextResponse } from "next/server"
import { LocationNotFoundError } from "@/lib/india-location"
import { getCurrentIndiaAirQuality } from "@/lib/india-air-quality-service"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const { searchParams } = new URL(request.url)
    const data = await getCurrentIndiaAirQuality(
      decodeURIComponent(params.location),
      searchParams.get("lat"),
      searchParams.get("lon"),
    )
    return NextResponse.json({ status: "success", data, source: data.data_source })
  } catch (error) {
    if (error instanceof LocationNotFoundError) {
      return NextResponse.json({ status: "error", message: error.message }, { status: 404 })
    }
    const message = error instanceof Error ? error.message : "Failed to fetch air-quality data."
    const status = message.includes("latitude and longitude") || message.includes("valid range") ? 400 : 502
    return NextResponse.json({ status: "error", message }, { status })
  }
}
