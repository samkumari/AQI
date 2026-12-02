import { type NextRequest, NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import { getAuthenticatedUser } from "@/lib/server/auth"
import { getChatCollection, getDatabase } from "@/lib/server/database"

export const runtime = "nodejs"

const guestRequestLimit = 12
const guestRequestWindowMs = 60_000
const guestRequests = new Map<string, { count: number; resetAt: number }>()

const supportedLanguages: Record<string, string> = {
  auto: "the language used by the user in their message",
  en: "English",
  hi: "Hindi",
  te: "Telugu",
  ta: "Tamil",
  kn: "Kannada",
  ml: "Malayalam",
  mr: "Marathi",
  bn: "Bengali",
  gu: "Gujarati",
  pa: "Punjabi",
  or: "Odia",
  ur: "Urdu",
  as: "Assamese",
  brx: "Bodo",
  doi: "Dogri",
  kok: "Konkani",
  ks: "Kashmiri",
  mai: "Maithili",
  mni: "Manipuri",
  sa: "Sanskrit",
  sat: "Santali",
  sd: "Sindhi",
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request)
    const body = await request.json()
    const { message, aqi, location, pollutants } = body
    const language = typeof body.language === "string" && body.language in supportedLanguages
      ? body.language
      : user?.preferredLanguage || "auto"

    if (typeof message !== "string" || !message.trim() || message.length > 4000) {
      return NextResponse.json({ status: "error", message: "Enter a message of up to 4,000 characters." }, { status: 400 })
    }

    let history: Array<{ role: string; content: unknown }> = []
    let chatMessages: Awaited<ReturnType<typeof getChatCollection>> | undefined
    let userId: ObjectId | undefined
    if (user) {
      userId = new ObjectId(user._id)
      chatMessages = await getChatCollection()
      history = await chatMessages
        .find({ userId }, { projection: { role: 1, content: 1 } })
        .sort({ createdAt: -1 })
        .limit(10)
        .toArray()
    } else {
      const clientIp = request.ip
        || request.headers.get("x-real-ip")
        || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
        || "unknown"
      const now = Date.now()
      const guestRequest = guestRequests.get(clientIp)
      if (guestRequest && guestRequest.resetAt > now && guestRequest.count >= guestRequestLimit) {
        return NextResponse.json(
          { status: "error", message: "Too many messages. Please wait a minute and try again." },
          { status: 429, headers: { "Retry-After": String(Math.ceil((guestRequest.resetAt - now) / 1000)) } },
        )
      }
      if (!guestRequest || guestRequest.resetAt <= now) {
        guestRequests.set(clientIp, { count: 1, resetAt: now + guestRequestWindowMs })
      } else {
        guestRequest.count += 1
      }
      if (guestRequests.size > 500) {
        for (const [ip, entry] of guestRequests) {
          if (entry.resetAt <= now) guestRequests.delete(ip)
        }
      }
    }

    let contextPrompt = `You are a friendly AI assistant specializing in air quality and its health impacts.
Reply in ${supportedLanguages[language]}. If set to automatic, identify the language from the user's latest message and reply in that same language. Support English and Indian languages including Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia, Urdu, Assamese, Bodo, Dogri, Konkani, Kashmiri, Maithili, Manipuri, Sanskrit, Santali, and Sindhi. If the user switches language, switch with them.
Be concise, practical, and culturally relevant to India. Do not diagnose or replace a clinician. Format responses clearly.`
    if (user?.healthPreferences) {
      contextPrompt += `\n\nThe user explicitly saved these health/accessibility preferences: ${user.healthPreferences}. Use them to personalize advice, but do not assume additional medical conditions.`
    }
    if (user?.savedLocations?.length) {
      contextPrompt += `\n\nThe user's saved locations are: ${user.savedLocations.join(", ")}. Use the selected location for relevant general advice, but never claim to know live conditions unless current AQI data is included in this request.`
    }

    if (location || aqi !== undefined || pollutants) {
      contextPrompt += `\n\nCurrent air quality context:`
      if (location) contextPrompt += `\n- Location: ${location}`
      if (aqi !== undefined) contextPrompt += `\n- AQI (Air Quality Index): ${aqi}`
      if (pollutants) {
        if (typeof pollutants.pm25 === "number") contextPrompt += `\n- PM2.5: ${pollutants.pm25} μg/m³`
        if (typeof pollutants.pm10 === "number") contextPrompt += `\n- PM10: ${pollutants.pm10} μg/m³`
        if (typeof pollutants.no2 === "number") contextPrompt += `\n- NO2: ${pollutants.no2} μg/m³`
        if (typeof pollutants.o3 === "number") contextPrompt += `\n- O3: ${pollutants.o3} μg/m³`
        if (typeof pollutants.so2 === "number") contextPrompt += `\n- SO2: ${pollutants.so2} μg/m³`
        if (typeof pollutants.co === "number") contextPrompt += `\n- CO: ${pollutants.co} mg/m³`
      }
    }

    const contents = [
      ...history.reverse().map((entry) => ({
        role: entry.role === "assistant" ? "model" : "user",
        parts: [{ text: String(entry.content) }],
      })),
      { role: "user", parts: [{ text: message.trim() }] },
    ]

    let responseText: string
    let fallbackNotice = ""
    const apiKey = process.env.GOOGLE_AI_API_KEY
    if (apiKey) {
      try {
        const geminiResponse = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: contextPrompt }] },
              contents,
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 512,
                thinkingConfig: { thinkingBudget: 0 },
              },
            }),
            signal: AbortSignal.timeout(15_000),
          },
        )

        if (!geminiResponse.ok) {
          console.error("Gemini chat API returned", geminiResponse.status)
          fallbackNotice = "The AI service is temporarily unavailable. Here is general guidance based on the dashboard data:\n\n"
          responseText = generateFallbackResponse(message, aqi, location)
        } else {
          const geminiData = await geminiResponse.json()
          responseText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || ""
          if (!responseText) {
            fallbackNotice = "The AI service returned no answer. Here is general guidance based on the dashboard data:\n\n"
            responseText = generateFallbackResponse(message, aqi, location)
          }
        }
      } catch (error) {
        console.error("Gemini chat request failed:", error)
        fallbackNotice = "The AI service is temporarily unavailable. Here is general guidance based on the dashboard data:\n\n"
        responseText = generateFallbackResponse(message, aqi, location)
      }
    } else {
      fallbackNotice = "AI responses are not configured. Here is general guidance based on the dashboard data:\n\n"
      responseText = generateFallbackResponse(message, aqi, location)
    }
    responseText = `${fallbackNotice}${responseText}`

    const timestamp = new Date()
    if (userId && chatMessages) {
      const database = await getDatabase()
      await database.collection("chat_messages").insertMany([
        { userId, role: "user", content: message.trim(), location: typeof location === "string" ? location.slice(0, 120) : null, aqi: typeof aqi === "number" ? aqi : null, createdAt: timestamp },
        { userId, role: "assistant", content: responseText, location: typeof location === "string" ? location.slice(0, 120) : null, aqi: typeof aqi === "number" ? aqi : null, createdAt: new Date(timestamp.getTime() + 1) },
      ])
      const messageCount = await chatMessages.countDocuments({ userId })
      if (messageCount > 500) {
        const oldMessages = await chatMessages
          .find({ userId }, { projection: { _id: 1 } })
          .sort({ createdAt: -1 })
          .skip(500)
          .toArray()
        if (oldMessages.length > 0) {
          await chatMessages.deleteMany({ _id: { $in: oldMessages.map((entry) => entry._id) } })
        }
      }
    }

    return NextResponse.json({
      status: "success",
      data: {
        response: responseText,
        timestamp: timestamp.toISOString(),
      },
    })
  } catch (error) {
    console.error("Chatbot API error:", error)
    const message = error instanceof Error ? error.message : "Failed to process message"
    return NextResponse.json(
      {
        status: "error",
        message,
      },
      { status: message.includes("not configured") ? 503 : 500 },
    )
  }
}

function generateFallbackResponse(message: string, aqi?: number, location?: string): string {
  const lowerMsg = message.toLowerCase()
  const aqiLevel = aqi || 0
  const place = location || "your area"

  if (lowerMsg.includes("safe") || lowerMsg.includes("outside") || lowerMsg.includes("outdoor") || lowerMsg.includes("go out")) {
    if (aqiLevel === 0) return `I need current AQI data to assess outdoor safety. Please check the dashboard for real-time readings.`
    if (aqiLevel <= 50) return `✅ **Good to go!** The air quality in ${place} is **Good** (AQI: ${aqiLevel}). It's perfectly safe to go outside. Enjoy the fresh air!`
    if (aqiLevel <= 100) return `🟡 **Generally safe.** The air quality in ${place} is **Moderate** (AQI: ${aqiLevel}). Most people can go outside freely. Unusually sensitive individuals may want to limit prolonged outdoor exertion.`
    if (aqiLevel <= 150) return `🟠 **Caution advised.** AQI is ${aqiLevel} in ${place} — **Unhealthy for Sensitive Groups**. If you have asthma, heart disease, or are elderly/child, limit outdoor time. Others can still go out briefly.`
    if (aqiLevel <= 200) return `🔴 **Limit outdoor time.** AQI is ${aqiLevel} — **Unhealthy** for everyone. Keep outdoor activities short and wear an N95 mask if you must go out.`
    return `🚨 **Stay indoors!** AQI is ${aqiLevel} — **Very Unhealthy / Hazardous**. Everyone should avoid outdoor exposure. Use air purifiers and keep windows closed.`
  }

  if (lowerMsg.includes("exercise") || lowerMsg.includes("run") || lowerMsg.includes("jog") || lowerMsg.includes("sport") || lowerMsg.includes("workout")) {
    if (aqiLevel === 0) return `Exercise is always good! Check your local AQI before outdoor workouts — anything below 100 is generally fine for most people.`
    if (aqiLevel <= 50) return `🏃 **Perfect for exercise!** AQI of ${aqiLevel} is **Good**. Go for that run, cycle, or outdoor workout — ideal conditions!`
    if (aqiLevel <= 100) return `🚶 **Light exercise OK.** AQI is ${aqiLevel}. Light to moderate exercise outdoors is fine. Avoid high-intensity prolonged workouts. Early morning is best.`
    if (aqiLevel <= 150) return `⚠️ **Exercise indoors if possible.** AQI is ${aqiLevel}. Sensitive individuals should exercise indoors. Others should keep it short and avoid peak hours (afternoon).`
    return `🏠 **Exercise indoors today.** AQI is ${aqiLevel} — too high for outdoor exercise. Indoor gym, yoga, or home workout is recommended.`
  }

  if (lowerMsg.includes("mask") || lowerMsg.includes("protection") || lowerMsg.includes("protect")) {
    if (aqiLevel > 150) return `😷 **Yes, wear a mask.** With AQI at ${aqiLevel}, an **N95 or KN95 mask** is strongly recommended outdoors. Regular surgical/cloth masks don't filter fine particles (PM2.5) effectively.`
    if (aqiLevel > 100) return `😷 **Consider a mask.** AQI is ${aqiLevel}. An N95 mask provides good protection. People with respiratory conditions should wear one.`
    return `😊 **Mask optional.** AQI is ${aqiLevel} — relatively clean air. No mask needed for most people, though N95s always offer extra protection if preferred.`
  }

  if (lowerMsg.includes("child") || lowerMsg.includes("kid") || lowerMsg.includes("baby") || lowerMsg.includes("infant")) {
    if (aqiLevel <= 50) return `👶 Children can play freely outdoors! AQI is ${aqiLevel} — excellent conditions for kids.`
    if (aqiLevel <= 100) return `👶 AQI is ${aqiLevel}. Outdoor play is fine for most children. Watch for any unusual coughing or eye irritation.`
    return `👶 **Protect children!** AQI is ${aqiLevel}. Keep children indoors or limit outdoor time to short periods. Children are especially vulnerable to air pollution.`
  }

  if (lowerMsg.includes("pm2.5") || lowerMsg.includes("pm10") || lowerMsg.includes("particulate") || lowerMsg.includes("pollutant")) {
    return `🔬 **About air pollutants:**\n• **PM2.5** — tiny particles that penetrate deep into lungs. Most dangerous. WHO safe level: <15μg/m³\n• **PM10** — larger particles, filtered by nose. WHO safe: <45μg/m³\n• **NO2** — from vehicles. Causes respiratory inflammation\n• **O3 (Ozone)** — forms on hot days. Aggravates asthma\n• The current AQI dashboard tracks all these for ${place}.`
  }

  if (lowerMsg.includes("aqi") || lowerMsg.includes("air quality index") || lowerMsg.includes("what is")) {
    return `📊 **Air Quality Index (AQI):**\n• **0-50** 🟢 Good — Safe for all\n• **51-100** 🟡 Moderate — Safe for most\n• **101-150** 🟠 Unhealthy for Sensitive Groups\n• **151-200** 🔴 Unhealthy — Everyone affected\n• **201-300** 🟣 Very Unhealthy\n• **301+** ⚫ Hazardous\n\n${aqiLevel ? `Current AQI in ${place}: **${aqiLevel}**` : "Check the dashboard for current AQI."}`
  }

  if (lowerMsg.includes("tip") || lowerMsg.includes("advice") || lowerMsg.includes("recommend") || lowerMsg.includes("suggestion") || lowerMsg.includes("hello") || lowerMsg.includes("hi")) {
    const tips = aqiLevel > 100
      ? `Given the current AQI of ${aqiLevel} in ${place}, here are some health tips:\n\n• 🏠 Stay indoors during peak pollution hours (afternoon)\n• 🪟 Keep windows and doors closed\n• 🌿 Use air purifiers with HEPA filters\n• 💧 Stay well hydrated\n• 😷 Wear N95 mask if going outside\n• 🏃 Exercise indoors today\n• 📱 Check AQI before planning outdoor activities`
      : `Here are healthy habits for good air quality management in ${place}:\n\n• 🌅 Exercise outdoors in the early morning (cleanest air)\n• 📊 Monitor daily AQI before outdoor plans\n• 💧 Stay hydrated — helps your body filter pollutants\n• 🌿 Keep indoor plants for natural air purification\n• 🚗 Avoid busy roads during rush hour\n• 🪟 Ventilate your home during low-pollution periods`
    return tips
  }

  return `I'm your **AI Health Assistant** for air quality guidance! 🌿\n\n${aqiLevel ? `Current AQI in ${place}: **${aqiLevel}**\n\n` : ""}You can ask me about:\n• Is it safe to go outside?\n• Should I exercise outdoors?\n• Do I need a mask?\n• Health tips for current conditions\n• What is AQI / pollutants?\n• Safety for children or sensitive groups`
}
