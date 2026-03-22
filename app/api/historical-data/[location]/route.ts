import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const { searchParams } = new URL(request.url)
    const days = Number.parseInt(searchParams.get("days") || "7")
    const location = params.location

    // Generate mock historical data
    const historicalData = []
    const baseAqi = 75

    for (let i = days; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)

      // Generate 24 hourly data points for each day
      for (let hour = 0; hour < 24; hour++) {
        const timestamp = new Date(date)
        timestamp.setHours(hour, 0, 0, 0)

        const hourlyVariation = Math.sin((hour * Math.PI) / 12) * 15 // Daily pattern
        const randomVariation = Math.random() * 20 - 10
        const aqi = Math.max(10, Math.min(200, baseAqi + hourlyVariation + randomVariation))

        historicalData.push({
          timestamp: timestamp.toISOString(),
          aqi: Math.round(aqi),
          pm25: Math.round(aqi * 0.4 + Math.random() * 5),
          pm10: Math.round(aqi * 0.6 + Math.random() * 8),
          no2: Math.round(aqi * 0.3 + Math.random() * 3),
          o3: Math.round(aqi * 0.8 + Math.random() * 10),
          so2: Math.round(aqi * 0.2 + Math.random() * 2),
          co: Math.round((aqi * 0.01 + Math.random() * 0.5) * 10) / 10,
        })
      }
    }

    return NextResponse.json({
      status: "success",
      data: {
        location,
        period: `${days} days`,
        data: historicalData,
      },
    })
  } catch (error) {
    return NextResponse.json({ status: "error", message: "Failed to fetch historical data" }, { status: 500 })
  }
}
