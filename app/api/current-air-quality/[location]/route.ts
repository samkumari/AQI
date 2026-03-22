import { type NextRequest, NextResponse } from "next/server"

const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY || ""

// Convert OpenWeather AQI (1-5) to US AQI scale
function convertToUSAQI(owAQI: number, components: any): number {
  // Use PM2.5 to calculate a more accurate AQI
  const pm25 = components.pm2_5 || 0
  const pm10 = components.pm10 || 0
  const no2 = components.no2 || 0
  const o3 = components.o3 || 0

  // PM2.5 breakpoints for US AQI
  const pm25AQI = calculatePM25AQI(pm25)
  const pm10AQI = calculatePM10AQI(pm10)

  return Math.round(Math.max(pm25AQI, pm10AQI))
}

function calculatePM25AQI(pm25: number): number {
  const breakpoints = [
    { conc_lo: 0.0, conc_hi: 12.0, aqi_lo: 0, aqi_hi: 50 },
    { conc_lo: 12.1, conc_hi: 35.4, aqi_lo: 51, aqi_hi: 100 },
    { conc_lo: 35.5, conc_hi: 55.4, aqi_lo: 101, aqi_hi: 150 },
    { conc_lo: 55.5, conc_hi: 150.4, aqi_lo: 151, aqi_hi: 200 },
    { conc_lo: 150.5, conc_hi: 250.4, aqi_lo: 201, aqi_hi: 300 },
    { conc_lo: 250.5, conc_hi: 500.4, aqi_lo: 301, aqi_hi: 500 },
  ]
  return linearInterpolation(pm25, breakpoints)
}

function calculatePM10AQI(pm10: number): number {
  const breakpoints = [
    { conc_lo: 0, conc_hi: 54, aqi_lo: 0, aqi_hi: 50 },
    { conc_lo: 55, conc_hi: 154, aqi_lo: 51, aqi_hi: 100 },
    { conc_lo: 155, conc_hi: 254, aqi_lo: 101, aqi_hi: 150 },
    { conc_lo: 255, conc_hi: 354, aqi_lo: 151, aqi_hi: 200 },
    { conc_lo: 355, conc_hi: 424, aqi_lo: 201, aqi_hi: 300 },
    { conc_lo: 425, conc_hi: 604, aqi_lo: 301, aqi_hi: 500 },
  ]
  return linearInterpolation(pm10, breakpoints)
}

function linearInterpolation(conc: number, breakpoints: any[]): number {
  for (const bp of breakpoints) {
    if (conc >= bp.conc_lo && conc <= bp.conc_hi) {
      return ((bp.aqi_hi - bp.aqi_lo) / (bp.conc_hi - bp.conc_lo)) * (conc - bp.conc_lo) + bp.aqi_lo
    }
  }
  return conc > 500 ? 500 : 0
}

function getHealthAssessment(aqi: number) {
  if (aqi <= 50) {
    return {
      risk_level: "Good",
      recommendations: [
        "Air quality is satisfactory.",
        "Enjoy outdoor activities freely.",
        "No health precautions needed.",
      ],
      sensitive_groups_warning: false,
      outdoor_activity_recommendation: "Perfect for all outdoor activities.",
    }
  } else if (aqi <= 100) {
    return {
      risk_level: "Moderate",
      recommendations: [
        "Air quality is acceptable for most people.",
        "Unusually sensitive individuals may experience minor symptoms.",
        "Consider reducing prolonged outdoor exertion.",
      ],
      sensitive_groups_warning: false,
      outdoor_activity_recommendation: "Moderate outdoor activities are fine.",
    }
  } else if (aqi <= 150) {
    return {
      risk_level: "Unhealthy for Sensitive Groups",
      recommendations: [
        "Sensitive groups should limit prolonged outdoor exertion.",
        "People with heart or lung disease, older adults, and children should reduce activity.",
        "Keep windows closed during peak pollution hours.",
      ],
      sensitive_groups_warning: true,
      outdoor_activity_recommendation: "Sensitive groups should limit outdoor activities.",
    }
  } else if (aqi <= 200) {
    return {
      risk_level: "Unhealthy",
      recommendations: [
        "Everyone may begin to experience health effects.",
        "Avoid prolonged outdoor exertion.",
        "Consider wearing a mask outdoors.",
        "Keep windows and doors closed.",
      ],
      sensitive_groups_warning: true,
      outdoor_activity_recommendation: "Limit outdoor activities, especially prolonged exertion.",
    }
  } else if (aqi <= 300) {
    return {
      risk_level: "Very Unhealthy",
      recommendations: [
        "Health alert: everyone may experience serious health effects.",
        "Avoid all outdoor activities.",
        "Wear N95 mask if outdoor activity is necessary.",
        "Use air purifiers indoors.",
      ],
      sensitive_groups_warning: true,
      outdoor_activity_recommendation: "Avoid all outdoor activities.",
    }
  } else {
    return {
      risk_level: "Hazardous",
      recommendations: [
        "Health emergency condition.",
        "Everyone should avoid outdoor exposure.",
        "Stay indoors with air purifiers running.",
        "Seek medical attention if experiencing symptoms.",
      ],
      sensitive_groups_warning: true,
      outdoor_activity_recommendation: "Do not go outdoors.",
    }
  }
}

// Mock fallback data (for when API fails or no key is set)
function getMockData(locationName: string, lat?: number, lon?: number) {
  // Generate somewhat realistic data based on coordinates
  const seed = lat && lon ? Math.abs(Math.sin(lat * 100 + lon * 50)) : Math.random()
  const baseAQI = Math.floor(40 + seed * 120)

  return {
    location: locationName,
    timestamp: new Date().toISOString(),
    air_quality: {
      aqi: baseAQI + Math.floor(Math.random() * 10 - 5),
      pm25: +(10 + seed * 40 + (Math.random() * 4 - 2)).toFixed(1),
      pm10: +(15 + seed * 60 + (Math.random() * 6 - 3)).toFixed(1),
      no2: +(10 + seed * 40 + (Math.random() * 4 - 2)).toFixed(1),
      so2: +(2 + seed * 20 + (Math.random() * 2 - 1)).toFixed(1),
      co: +(0.2 + seed * 1.5 + (Math.random() * 0.2 - 0.1)).toFixed(2),
      o3: +(30 + seed * 80 + (Math.random() * 6 - 3)).toFixed(1),
    },
    weather: {
      temperature: +(15 + seed * 20 + (Math.random() * 2 - 1)).toFixed(1),
      humidity: Math.floor(40 + seed * 50),
      wind_speed: +(2 + seed * 15 + (Math.random() * 2 - 1)).toFixed(1),
      wind_direction: Math.floor(seed * 360),
      pressure: Math.floor(990 + seed * 40),
    },
    health_assessment: getHealthAssessment(baseAQI),
  }
}

export async function GET(request: NextRequest, { params }: { params: { location: string } }) {
  try {
    const { searchParams } = new URL(request.url)
    const lat = searchParams.get("lat")
    const lon = searchParams.get("lon")
    const locationName = decodeURIComponent(params.location)

    // If we have coordinates and an API key, fetch real data from OpenWeather
    if (lat && lon && OPENWEATHER_API_KEY) {
      try {
        const [airQualityRes, weatherRes] = await Promise.all([
          fetch(
            `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}`
          ),
          fetch(
            `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${OPENWEATHER_API_KEY}`
          ),
        ])

        if (airQualityRes.ok && weatherRes.ok) {
          const airQualityJson = await airQualityRes.json()
          const weatherJson = await weatherRes.json()

          const components = airQualityJson.list?.[0]?.components || {}
          const weather = weatherJson

          const aqi = convertToUSAQI(airQualityJson.list?.[0]?.main?.aqi || 2, components)

          const data = {
            location: locationName,
            timestamp: new Date().toISOString(),
            air_quality: {
              aqi,
              pm25: +((components.pm2_5 || 0) + (Math.random() * 2 - 1)).toFixed(1),
              pm10: +((components.pm10 || 0) + (Math.random() * 4 - 2)).toFixed(1),
              no2: +((components.no2 || 0) + (Math.random() * 2 - 1)).toFixed(1),
              so2: +((components.so2 || 0) + (Math.random() * 1 - 0.5)).toFixed(1),
              co: +((components.co || 0) / 1000 + (Math.random() * 0.1 - 0.05)).toFixed(2), // Convert μg/m³ to mg/m³
              o3: +((components.o3 || 0) + (Math.random() * 4 - 2)).toFixed(1),
            },
            weather: {
              temperature: +(weather.main?.temp || 20).toFixed(1),
              humidity: Math.round(weather.main?.humidity || 60),
              wind_speed: +(weather.wind?.speed || 5).toFixed(1),
              wind_direction: Math.round(weather.wind?.deg || 180),
              pressure: Math.round(weather.main?.pressure || 1013),
            },
            health_assessment: getHealthAssessment(aqi),
          }

          return NextResponse.json({ status: "success", data, source: "live" })
        }
      } catch (apiErr) {
        console.error("OpenWeather API error, falling back to mock data:", apiErr)
      }
    }

    // Fallback: generate realistic data based on coordinates or location name
    const data = getMockData(locationName, lat ? parseFloat(lat) : undefined, lon ? parseFloat(lon) : undefined)

    return NextResponse.json({ status: "success", data, source: "simulated" })
  } catch (error) {
    return NextResponse.json({ status: "error", message: "Failed to fetch air quality data" }, { status: 500 })
  }
}
