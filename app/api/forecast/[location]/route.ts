import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const location = params.location

    // Generate mock forecast data for the next 7 days
    const forecast = []
    const baseAqi = 75

    for (let i = 0; i < 7; i++) {
      const date = new Date()
      date.setDate(date.getDate() + i)

      const variation = Math.sin(i * 0.5) * 20 + Math.random() * 10 - 5
      const aqi = Math.max(10, Math.min(200, baseAqi + variation))

      forecast.push({
        date: date.toISOString().split("T")[0],
        aqi: Math.round(aqi),
        pm25: Math.round(aqi * 0.4 + Math.random() * 5),
        pm10: Math.round(aqi * 0.6 + Math.random() * 8),
        no2: Math.round(aqi * 0.3 + Math.random() * 3),
        o3: Math.round(aqi * 0.8 + Math.random() * 10),
        temperature: Math.round(20 + Math.random() * 10),
        humidity: Math.round(50 + Math.random() * 30),
      })
    }

    return NextResponse.json({
      status: "success",
      data: {
        location,
        forecast,
      },
    })
  } catch (error) {
    return NextResponse.json({ status: "error", message: "Failed to fetch forecast data" }, { status: 500 })
  }
}
