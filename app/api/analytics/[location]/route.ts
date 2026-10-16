import { type NextRequest, NextResponse } from "next/server"
import { calculateRollingCpcbAqi, getCpcbCategory, type PollutantName } from "@/lib/cpcb-aqi"
import { LocationNotFoundError, resolveIndiaLocation } from "@/lib/india-location"
import { fetchOpenMeteoHourly } from "@/lib/open-meteo"

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function average(values: Array<number | null>): number | null {
  const available = values.filter((value): value is number => value !== null && Number.isFinite(value))
  if (available.length === 0) return null
  return available.reduce((total, value) => total + value, 0) / available.length
}

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const { searchParams } = new URL(request.url)
    const location = await resolveIndiaLocation(
      decodeURIComponent(params.location),
      searchParams.get("lat"),
      searchParams.get("lon"),
    )
    const endDate = new Date()
    const startDate = new Date(endDate)
    startDate.setUTCDate(startDate.getUTCDate() - 31)
    const hourly = await fetchOpenMeteoHourly(
      location.latitude,
      location.longitude,
      { startDate: formatDate(startDate), endDate: formatDate(endDate) },
      3600,
    )
    const history = hourly.flatMap((measurement, index) => {
      const rolling = calculateRollingCpcbAqi(hourly, index)
      if (!rolling) return []
      return [{
        timestamp: measurement.timestamp,
        aqi: rolling.aqi,
        category: getCpcbCategory(rolling.aqi),
        primary_pollutant: rolling.primaryPollutant,
        pm25: rolling.pm25,
        pm10: rolling.pm10,
        no2: rolling.no2,
        so2: rolling.so2,
        co: rolling.co,
        o3: rolling.o3,
      }]
    })

    if (history.length < 24) {
      return NextResponse.json(
        { status: "error", message: "Not enough valid hourly data for a 30-day CPCB-style AQI analysis." },
        { status: 502 },
      )
    }

    const aqiValues = history.map((item) => item.aqi)
    const averageAqi = average(aqiValues)
    const currentAqi = aqiValues[aqiValues.length - 1]
    const recent = aqiValues.slice(-168)
    const older = aqiValues.slice(-336, -168)
    const recentAverage = average(recent) ?? currentAqi
    const olderAverage = average(older) ?? recentAverage
    const changePct = olderAverage > 0 ? Math.round(((recentAverage - olderAverage) / olderAverage) * 100) : 0
    const change24h =
      aqiValues.length > 24 ? currentAqi - aqiValues[aqiValues.length - 25] : null
    const pollutantNames: PollutantName[] = ["pm25", "pm10", "no2", "so2", "co", "o3"]
    const pollutantAverages = Object.fromEntries(
      pollutantNames.map((pollutant) => [
        pollutant,
        average(hourly.map((measurement) => measurement[pollutant])),
      ]),
    )
    const distribution = {
      good: aqiValues.filter((value) => value <= 50).length,
      satisfactory: aqiValues.filter((value) => value > 50 && value <= 100).length,
      moderate: aqiValues.filter((value) => value > 100 && value <= 200).length,
      poor: aqiValues.filter((value) => value > 200 && value <= 300).length,
      very_poor: aqiValues.filter((value) => value > 300 && value <= 400).length,
      severe: aqiValues.filter((value) => value > 400).length,
    }

    return NextResponse.json({
      status: "success",
      data: {
        location: location.displayName,
        requested_location: params.location,
        period: "30 days",
        total_measurements: history.length,
        timestamp: new Date().toISOString(),
        data_source: "Open-Meteo CAMS model estimate",
        aqi_standard: "CPCB India AQI calculation method (estimated; not CPCB station data)",
        data_quality: "model_estimate",
        summary: {
          current_aqi: currentAqi,
          current_category: getCpcbCategory(currentAqi),
          average_aqi: Math.round(averageAqi ?? currentAqi),
          max_aqi: Math.max(...aqiValues),
          min_aqi: Math.min(...aqiValues),
          trend: recentAverage < olderAverage ? "improving" : recentAverage > olderAverage ? "worsening" : "stable",
          change_pct: changePct,
          change_7d: changePct,
          change_24h: change24h,
        },
        pollutants: Object.fromEntries(
          pollutantNames.map((pollutant) => [
            pollutant,
            {
              value:
                pollutantAverages[pollutant] === null
                  ? null
                  : Number(pollutantAverages[pollutant]?.toFixed(pollutant === "co" ? 2 : 1)),
            },
          ]),
        ),
        aqi_distribution: distribution,
        historical_data: history.slice(-168),
      },
    })
  } catch (error) {
    if (error instanceof LocationNotFoundError) {
      return NextResponse.json({ status: "error", message: error.message }, { status: 404 })
    }
    const message = error instanceof Error ? error.message : "Failed to calculate analytics."
    const status = message.includes("latitude and longitude") || message.includes("valid range") ? 400 : 502
    return NextResponse.json({ status: "error", message }, { status })
  }
}
