import { type NextRequest, NextResponse } from "next/server"
import { calculateRollingCpcbAqi, getCpcbCategory } from "@/lib/cpcb-aqi"
import { LocationNotFoundError, resolveIndiaLocation } from "@/lib/india-location"
import { fetchOpenMeteoHourly } from "@/lib/open-meteo"

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const { searchParams } = new URL(request.url)
    const days = Number(searchParams.get("days") || "7")
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      return NextResponse.json(
        { status: "error", message: "days must be an integer between 1 and 30." },
        { status: 400 },
      )
    }

    const location = await resolveIndiaLocation(
      decodeURIComponent(params.location),
      searchParams.get("lat"),
      searchParams.get("lon"),
    )
    const endDate = new Date()
    const startDate = new Date(endDate)
    startDate.setUTCDate(startDate.getUTCDate() - days - 1)
    const hourly = await fetchOpenMeteoHourly(
      location.latitude,
      location.longitude,
      { startDate: formatDate(startDate), endDate: formatDate(endDate) },
      3600,
    )
    const requestedStart = Date.now() - days * 24 * 60 * 60 * 1000

    const data = hourly.flatMap((measurement, index) => {
      const timestamp = Date.parse(measurement.timestamp)
      if (!Number.isFinite(timestamp) || timestamp < requestedStart) return []
      const rolling = calculateRollingCpcbAqi(hourly, index)
      if (!rolling) return []
      return [{
        timestamp: measurement.timestamp,
        aqi: rolling.aqi,
        category: getCpcbCategory(rolling.aqi),
        primary_pollutant: rolling.primaryPollutant,
        sub_indices: rolling.subIndices,
        pm25: rolling.pm25,
        pm10: rolling.pm10,
        no2: rolling.no2,
        so2: rolling.so2,
        co: rolling.co,
        o3: rolling.o3,
      }]
    })

    if (data.length === 0) {
      return NextResponse.json(
        {
          status: "error",
          message: "The provider returned no complete hourly windows for CPCB-style AQI calculation.",
        },
        { status: 502 },
      )
    }

    return NextResponse.json({
      status: "success",
      data: {
        location: location.displayName,
        requested_location: params.location,
        period: `${days} days`,
        data_points: data.length,
        data_source: "Open-Meteo CAMS model estimate",
        aqi_standard: "CPCB India AQI calculation method (estimated; not CPCB station data)",
        data_quality: "model_estimate",
        data,
      },
    })
  } catch (error) {
    if (error instanceof LocationNotFoundError) {
      return NextResponse.json({ status: "error", message: error.message }, { status: 404 })
    }
    const message = error instanceof Error ? error.message : "Failed to fetch historical data."
    const status = message.includes("latitude and longitude") || message.includes("valid range") ? 400 : 502
    return NextResponse.json({ status: "error", message }, { status })
  }
}
