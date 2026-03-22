import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const location = params.location

    const healthRiskData = {
      location,
      timestamp: new Date().toISOString(),
      overall_risk: "Moderate",
      risk_score: 65,
      demographic_risks: {
        children: { risk_level: "High", score: 85 },
        elderly: { risk_level: "High", score: 80 },
        pregnant_women: { risk_level: "Moderate", score: 70 },
        heart_disease: { risk_level: "High", score: 90 },
        asthma: { risk_level: "Very High", score: 95 },
        healthy_adults: { risk_level: "Low", score: 45 },
      },
      recommendations: [
        "Limit outdoor activities during peak pollution hours (6-10 AM, 6-10 PM)",
        "Use air purifiers indoors, especially in bedrooms",
        "Wear N95 masks when outdoors for extended periods",
        "Stay hydrated and maintain a healthy diet rich in antioxidants",
      ],
      health_alerts: [
        {
          type: "warning",
          message: "Air quality may be unhealthy for sensitive groups",
          affected_groups: ["Children", "Elderly", "People with respiratory conditions"],
        },
      ],
    }

    return NextResponse.json({
      status: "success",
      data: healthRiskData,
    })
  } catch (error) {
    return NextResponse.json({ status: "error", message: "Failed to fetch health risk data" }, { status: 500 })
  }
}
