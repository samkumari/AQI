import { type NextRequest, NextResponse } from "next/server"

const GOOGLE_AI_API_KEY = process.env.GOOGLE_AI_API_KEY || ""

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const location = decodeURIComponent(params.location)
    const { searchParams } = new URL(request.url)
    const aqi = searchParams.get("aqi")
    const aqiNum = aqi ? parseInt(aqi) : 0

    const prompt = `Provide a detailed air quality analysis for ${location}${
      aqi ? ` with current AQI of ${aqi}` : ""
    }. Include: what the AQI level means, which groups are at risk, recommended precautions, and best times for outdoor activities. Max 200 words.`

    // Try Gemini API
    if (GOOGLE_AI_API_KEY) {
      try {
        const geminiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent"
        const geminiResponse = await fetch(geminiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": GOOGLE_AI_API_KEY,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 512,
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
        })

        if (geminiResponse.ok) {
          const geminiData = await geminiResponse.json()
          const analysis = geminiData.candidates?.[0]?.content?.parts?.[0]?.text
          if (analysis) {
            return NextResponse.json({
              status: "success",
              data: { analysis, timestamp: new Date().toISOString() },
            })
          }
        }
        console.log(`Gemini analyze API returned ${geminiResponse.status}, using fallback`)
      } catch (err) {
        console.log("Gemini analyze failed:", err)
      }
    }

    // Smart fallback analysis
    const analysis = generateFallbackAnalysis(location, aqiNum)
    return NextResponse.json({
      status: "success",
      data: { analysis, timestamp: new Date().toISOString() },
    })
  } catch (error) {
    return NextResponse.json(
      { status: "error", message: "Failed to get analysis" },
      { status: 500 }
    )
  }
}

function generateFallbackAnalysis(location: string, aqi: number): string {
  let level = "Unknown"
  let color = ""
  let riskGroups = ""
  let precautions = ""
  let outdoorTimes = ""

  if (aqi <= 50) {
    level = "Good"; color = "🟢"
    riskGroups = "No groups at particular risk."
    precautions = "No special precautions needed."
    outdoorTimes = "Any time of day is suitable for outdoor activities."
  } else if (aqi <= 100) {
    level = "Moderate"; color = "🟡"
    riskGroups = "Unusually sensitive individuals may be mildly affected."
    precautions = "Sensitive people should consider limiting prolonged outdoor exertion."
    outdoorTimes = "Early morning or evening is best for exercise."
  } else if (aqi <= 150) {
    level = "Unhealthy for Sensitive Groups"; color = "🟠"
    riskGroups = "People with asthma, heart disease, the elderly, and children."
    precautions = "Sensitive groups should limit outdoor time. Use masks if needed."
    outdoorTimes = "Early morning (before 8 AM) when levels are typically lower."
  } else if (aqi <= 200) {
    level = "Unhealthy"; color = "🔴"
    riskGroups = "Everyone may experience health effects."
    precautions = "Limit outdoor exposure. Wear N95 mask outdoors. Keep windows closed."
    outdoorTimes = "Minimize all outdoor time. Short errands only."
  } else {
    level = "Very Unhealthy / Hazardous"; color = "🚨"
    riskGroups = "Everyone is at serious health risk."
    precautions = "Stay indoors. Run HEPA air purifiers. Seek medical help if symptomatic."
    outdoorTimes = "Avoid all outdoor activities."
  }

  return `📊 **Air Quality Analysis: ${location}**\n\n${color} **Level: ${level}** (AQI: ${aqi > 0 ? aqi : "N/A"})\n\n**At-risk groups:** ${riskGroups}\n\n**Precautions:** ${precautions}\n\n**Best outdoor times:** ${outdoorTimes}\n\nMonitor the AQI dashboard for real-time updates as conditions can change throughout the day.`
}
