import { type NextRequest, NextResponse } from "next/server"
import { calculateRollingCpcbAqi, getHealthAssessment } from "@/lib/cpcb-aqi"
import { LocationNotFoundError, resolveIndiaLocation } from "@/lib/india-location"
import { fetchOpenMeteoHourly } from "@/lib/open-meteo"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const { searchParams } = new URL(request.url)
    const hours = Number(searchParams.get("hours") || "72")
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
      return NextResponse.json(
        { status: "error", message: "hours must be an integer between 1 and 168." },
        { status: 400 },
      )
    }

    const location = await resolveIndiaLocation(
      decodeURIComponent(params.location),
      searchParams.get("lat"),
      searchParams.get("lon"),
    )
    const hourly = await fetchOpenMeteoHourly(
      location.latitude,
      location.longitude,
      { pastDays: 1, forecastDays: Math.min(7, Math.ceil(hours / 24)) },
      1800,
    )
    const now = Date.now()
    const deadline = now + hours * 60 * 60 * 1000
    const forecasts = hourly.flatMap((measurement, index) => {
      const timestamp = Date.parse(measurement.timestamp)
      if (!Number.isFinite(timestamp) || timestamp <= now || timestamp > deadline) return []
      const rolling = calculateRollingCpcbAqi(hourly, index)
      if (!rolling) return []
      const healthAssessment = getHealthAssessment(rolling.aqi, rolling.primaryPollutant.name)
      return [{
        timestamp: measurement.timestamp,
        predicted_aqi: rolling.aqi,
        category: healthAssessment.risk_level,
        primary_pollutant: rolling.primaryPollutant,
        pollutants: {
          pm25: rolling.pm25,
          pm10: rolling.pm10,
          no2: rolling.no2,
          so2: rolling.so2,
          co: rolling.co,
          o3: rolling.o3,
        },
        health_assessment: healthAssessment,
      }]
    })

    if (forecasts.length === 0) {
      return NextResponse.json(
        { status: "error", message: "No valid hourly AQ forecast was available for this location." },
        { status: 502 },
      )
    }

    const averageAqi = Math.round(
      forecasts.reduce((total, forecast) => total + forecast.predicted_aqi, 0) / forecasts.length,
    )
    return NextResponse.json({
      status: "success",
      data: {
        location: location.displayName,
        requested_location: params.location,
        model_type: "Open-Meteo CAMS forecast",
        forecast_horizon: `${hours} hours`,
        data_source: "Open-Meteo CAMS model estimate",
        aqi_standard: "CPCB India AQI calculation method (estimated; not CPCB station data)",
        confidence_score: null,
        confidence_note: "The provider does not supply a calibrated confidence score.",
        forecasts,
        model_performance: {
          average_aqi: averageAqi,
          data_source: "Open-Meteo CAMS air-quality forecast",
          notes: "Forecast AQI is calculated from CPCB India pollutant breakpoints and rolling averaging windows.",
        },
      },
    })
  } catch (error) {
    if (error instanceof LocationNotFoundError) {
      return NextResponse.json({ status: "error", message: error.message }, { status: 404 })
    }
    const message = error instanceof Error ? error.message : "Failed to fetch forecast data."
    const status = message.includes("latitude and longitude") || message.includes("valid range") ? 400 : 502
    return NextResponse.json({ status: "error", message }, { status })
  }
}
