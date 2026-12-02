import { type NextRequest, NextResponse } from "next/server"
import { generateGeminiText } from "../../../../../lib/server/gemini"

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const location = decodeURIComponent(params.location)
    const { searchParams } = new URL(request.url)
    const aqi = searchParams.get("aqi")
    const aqiNum = aqi ? parseInt(aqi) : 0

    const prompt = `Provide 5 practical health tips for someone in ${location}${
      aqi ? ` where AQI is ${aqi}` : ""
    }. Be specific, actionable, and concise. Format as a clear numbered list.`

    const aiSuggestions = await generateGeminiText({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      maxOutputTokens: 400,
    })
    if (aiSuggestions) {
      return NextResponse.json({
        status: "success",
        data: { suggestions: aiSuggestions, timestamp: new Date().toISOString() },
      })
    }

    // Smart fallback suggestions
    const suggestions = generateFallbackSuggestions(location, aqiNum)
    return NextResponse.json({
      status: "success",
      data: { suggestions, timestamp: new Date().toISOString() },
    })
  } catch (error) {
    return NextResponse.json(
      { status: "error", message: "Failed to get suggestions" },
      { status: 500 }
    )
  }
}

function generateFallbackSuggestions(location: string, aqi: number): string {
  if (aqi > 150) {
    return `Health Tips for ${location} (AQI: ${aqi} — Unhealthy)\n\n1. 🏠 Stay indoors and keep windows closed to avoid outdoor air\n2. 😷 Wear an N95/KN95 mask if you must go outside\n3. 🌬️ Run air purifiers with HEPA filters indoors\n4. 💧 Stay well hydrated — helps your respiratory system\n5. 🚫 Avoid outdoor exercise — switch to indoor workouts today\n6. 👶 Keep children and elderly indoors as much as possible\n7. 🩺 If you experience chest tightness or difficulty breathing, seek medical help`
  }
  if (aqi > 100) {
    return `Health Tips for ${location} (AQI: ${aqi} — Moderate/Sensitive)\n\n1. ⏰ Plan outdoor activities in early morning when air is cleaner\n2. 😷 Sensitive individuals (asthma, heart disease) should wear a mask\n3. 🏃 Limit intense outdoor exercise to under 30 minutes\n4. 🪟 Close windows during afternoon peak pollution hours\n5. 💧 Drink plenty of water to help your lungs clear pollutants\n6. 📱 Check AQI updates regularly throughout the day\n7. 🌿 Keep indoor plants — they help filter indoor air naturally`
  }
  return `Health Tips for ${location} (AQI: ${aqi > 0 ? aqi : "Good"} — Healthy Conditions)\n\n1. 🌅 Great day for outdoor activities! AQI levels are healthy\n2. 🏃 Exercise freely outdoors — morning or evening are both fine\n3. 🪟 Open windows to ventilate your home with fresh air\n4. 💧 Stay hydrated throughout the day\n5. 📊 Continue monitoring AQI daily as conditions can change\n6. 🚗 Avoid idling engines and reduce vehicle emissions\n7. 🌳 Consider trees and indoor plants to maintain healthy air quality`
}
