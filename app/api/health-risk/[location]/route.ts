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
    const affectedGroups =
      aqi > 100
        ? ["Children", "Older adults", "Pregnant people", "People with heart or lung disease"]
        : aqi > 50
          ? ["Unusually sensitive people"]
          : []

    return NextResponse.json({
      status: "success",
      data: {
        location: current.location,
        timestamp: current.timestamp,
        overall_risk: current.health_assessment.risk_level,
        aqi,
        primary_pollutant: current.air_quality.primary_pollutant,
        recommendations: current.health_assessment.recommendations,
        outdoor_activity_recommendation: current.health_assessment.outdoor_activity_recommendation,
        sensitive_groups_warning: current.health_assessment.sensitive_groups_warning,
        affected_groups: affectedGroups,
        health_alerts:
          aqi > 50
            ? [
                {
                  type: "air_quality",
                  severity: aqi > 200 ? "high" : aqi > 100 ? "medium" : "low",
                  message: `${current.health_assessment.risk_level} air quality; follow the exposure guidance for the dominant pollutant ${current.air_quality.primary_pollutant.name}.`,
                  affected_groups: affectedGroups,
                },
              ]
            : [],
        data_source: current.data_source,
        aqi_standard: current.aqi_standard,
        assessment_basis: current.health_assessment.basis,
      },
    })
  } catch (error) {
    if (error instanceof LocationNotFoundError) {
      return NextResponse.json({ status: "error", message: error.message }, { status: 404 })
    }
    const message = error instanceof Error ? error.message : "Failed to calculate health risk."
    const status = message.includes("latitude and longitude") || message.includes("valid range") ? 400 : 502
    return NextResponse.json({ status: "error", message }, { status })
  }
}
