import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const location = params.location

    const healthAlerts = [
      {
        id: "1",
        type: "air_quality",
        severity: "medium",
        title: "Moderate Air Quality Alert",
        message:
          "Air quality is moderate. Sensitive individuals should consider limiting prolonged outdoor activities.",
        timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(), // 30 minutes ago
        location,
        dismissed: false,
      },
      {
        id: "2",
        type: "health_advisory",
        severity: "low",
        title: "Pollen Count Advisory",
        message: "High pollen count detected. Individuals with allergies should take precautions.",
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
        location,
        dismissed: false,
      },
      {
        id: "3",
        type: "weather_impact",
        severity: "high",
        title: "Weather Impact Warning",
        message: "Low wind conditions may lead to increased pollution accumulation.",
        timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 hours ago
        location,
        dismissed: false,
      },
    ]

    return NextResponse.json({
      status: "success",
      data: healthAlerts,
    })
  } catch (error) {
    return NextResponse.json({ status: "error", message: "Failed to fetch health alerts" }, { status: 500 })
  }
}
