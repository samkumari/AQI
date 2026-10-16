import { type NextRequest, NextResponse } from "next/server"
import { LocationNotFoundError } from "@/lib/india-location"
import { getCurrentIndiaAirQuality } from "@/lib/india-air-quality-service"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const { searchParams } = new URL(request.url)
    const current = await getCurrentIndiaAirQuality(
      decodeURIComponent(params.location),
      searchParams.get("lat"),
      searchParams.get("lon"),
    )
    const aqi = current.air_quality.aqi
    const alerts = []

    if (aqi > 50) {
      alerts.push({
        id: `aqi-${current.timestamp}`,
        type: "air_quality",
        severity: aqi > 200 ? "high" : aqi > 100 ? "medium" : "low",
        title: `${current.health_assessment.risk_level} air quality`,
        message: `${current.air_quality.primary_pollutant.name} is the main AQI driver. ${current.health_assessment.outdoor_activity_recommendation}`,
        timestamp: current.timestamp,
        location: current.location,
        affected_groups:
          aqi > 100
            ? ["Children", "Older adults", "Pregnant people", "People with heart or lung disease"]
            : ["Unusually sensitive people"],
        dismissed: false,
      })
    }

    const temperature = current.weather?.temperature
    if (temperature !== null && temperature !== undefined && temperature >= 40) {
      alerts.push({
        id: `heat-${current.timestamp}`,
        type: "weather_impact",
        severity: "high",
        title: "Extreme heat conditions",
        message: `The modeled temperature is ${temperature.toFixed(1)}°C. Avoid midday exertion, seek shade, and drink water regularly.`,
        timestamp: current.timestamp,
        location: current.location,
        affected_groups: ["Children", "Older adults", "Outdoor workers", "People with chronic illness"],
        dismissed: false,
      })
    }

    return NextResponse.json({
      status: "success",
      data: alerts,
      data_source: current.data_source,
      aqi_standard: current.aqi_standard,
    })
  } catch (error) {
    if (error instanceof LocationNotFoundError) {
      return NextResponse.json({ status: "error", message: error.message }, { status: 404 })
    }
    const message = error instanceof Error ? error.message : "Failed to create health alerts."
    const status = message.includes("latitude and longitude") || message.includes("valid range") ? 400 : 502
    return NextResponse.json({ status: "error", message }, { status })
  }
}
