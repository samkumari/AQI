import type { HourlyAirQuality, PollutantName, PollutantValues, WeatherValues } from "@/lib/cpcb-aqi"

const AIR_QUALITY_ENDPOINT = "https://air-quality-api.open-meteo.com/v1/air-quality"
const WEATHER_ENDPOINT = "https://api.open-meteo.com/v1/forecast"
const HOURLY_POLLUTANTS = [
  "pm2_5",
  "pm10",
  "nitrogen_dioxide",
  "sulphur_dioxide",
  "ozone",
  "carbon_monoxide",
].join(",")

interface OpenMeteoHourlyResponse {
  hourly?: Record<string, Array<string | number | null>>
}

function finiteNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export async function fetchOpenMeteoHourly(
  latitude: number,
  longitude: number,
  range:
    | { pastDays: number; forecastDays: number }
    | { startDate: string; endDate: string },
  revalidateSeconds = 1800,
): Promise<HourlyAirQuality[]> {
  const url = new URL(AIR_QUALITY_ENDPOINT)
  url.searchParams.set("latitude", String(latitude))
  url.searchParams.set("longitude", String(longitude))
  url.searchParams.set("hourly", HOURLY_POLLUTANTS)
  url.searchParams.set("timezone", "GMT")
  if ("pastDays" in range) {
    url.searchParams.set("past_days", String(range.pastDays))
    url.searchParams.set("forecast_days", String(range.forecastDays))
  } else {
    url.searchParams.set("start_date", range.startDate)
    url.searchParams.set("end_date", range.endDate)
  }

  const response = await fetch(url, { next: { revalidate: revalidateSeconds } })
  if (!response.ok) throw new Error(`Open-Meteo air-quality request failed (HTTP ${response.status}).`)
  const result = (await response.json()) as OpenMeteoHourlyResponse
  const hourly = result.hourly
  const times = hourly?.time
  if (!Array.isArray(times)) throw new Error("Open-Meteo returned no hourly air-quality observations.")

  const at = (field: string, index: number): number | null => finiteNumber(hourly?.[field]?.[index])
  return times.flatMap((rawTime, index) => {
    if (typeof rawTime !== "string") return []
    const timestamp = rawTime.endsWith("Z") ? rawTime : `${rawTime}:00Z`
    const carbonMonoxide = at("carbon_monoxide", index)
    const pollutants: PollutantValues = {
      pm25: at("pm2_5", index),
      pm10: at("pm10", index),
      no2: at("nitrogen_dioxide", index),
      so2: at("sulphur_dioxide", index),
      o3: at("ozone", index),
      co: carbonMonoxide === null ? null : carbonMonoxide / 1000,
    }
    return [{ timestamp, ...pollutants }]
  })
}

export async function fetchOpenMeteoWeather(
  latitude: number,
  longitude: number,
): Promise<WeatherValues | null> {
  const url = new URL(WEATHER_ENDPOINT)
  url.searchParams.set("latitude", String(latitude))
  url.searchParams.set("longitude", String(longitude))
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,surface_pressure",
  )
  url.searchParams.set("wind_speed_unit", "ms")
  url.searchParams.set("timezone", "GMT")

  const response = await fetch(url, { next: { revalidate: 300 } })
  if (!response.ok) return null
  const result = (await response.json()) as {
    current?: Record<string, string | number | null>
  }
  const current = result.current
  if (!current) return null
  return {
    temperature: finiteNumber(current.temperature_2m),
    humidity: finiteNumber(current.relative_humidity_2m),
    wind_speed: finiteNumber(current.wind_speed_10m),
    wind_direction: finiteNumber(current.wind_direction_10m),
    pressure: finiteNumber(current.surface_pressure),
  }
}

export function latestObservationIndex(measurements: HourlyAirQuality[], now = Date.now()): number {
  let index = -1
  for (let i = 0; i < measurements.length; i++) {
    const timestamp = Date.parse(measurements[i].timestamp)
    if (Number.isFinite(timestamp) && timestamp <= now) index = i
  }
  return index
}

export function pollutantValue(
  measurement: HourlyAirQuality,
  pollutant: PollutantName,
): number | null {
  return measurement[pollutant]
}
