import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const location = params.location

    const analyticsData = {
      location,
      timestamp: new Date().toISOString(),
      summary: {
        current_aqi: 85,
        trend: "improving",
        change_24h: -5,
        change_7d: -12,
      },
      pollutants: {
        pm25: { value: 35.2, percentage: 42, trend: "stable" },
        pm10: { value: 45.8, percentage: 28, trend: "decreasing" },
        no2: { value: 28.5, percentage: 15, trend: "increasing" },
        o3: { value: 65.4, percentage: 12, trend: "stable" },
        so2: { value: 12.3, percentage: 2, trend: "decreasing" },
        co: { value: 0.8, percentage: 1, trend: "stable" },
      },
      health_metrics: {
        risk_score: 65,
        affected_population: 25000,
        hospital_visits_increase: 8,
        respiratory_cases: 145,
      },
      weather_correlation: {
        temperature_impact: "moderate",
        wind_effectiveness: "high",
        humidity_factor: "low",
      },
    }

    return NextResponse.json({
      status: "success",
      data: analyticsData,
    })
  } catch (error) {
    return NextResponse.json({ status: "error", message: "Failed to fetch analytics data" }, { status: 500 })
  }
}
