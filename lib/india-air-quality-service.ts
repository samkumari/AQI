import { calculateRollingCpcbAqi, getHealthAssessment } from "@/lib/cpcb-aqi"
import { resolveIndiaLocation } from "@/lib/india-location"
import { fetchOpenMeteoHourly, fetchOpenMeteoWeather, latestObservationIndex } from "@/lib/open-meteo"

export async function getCurrentIndiaAirQuality(
  locationName: string,
  latitude?: string | null,
  longitude?: string | null,
) {
  const location = await resolveIndiaLocation(locationName, latitude, longitude)
  const hourly = await fetchOpenMeteoHourly(
    location.latitude,
    location.longitude,
    { pastDays: 1, forecastDays: 1 },
    300,
  )
  const currentIndex = latestObservationIndex(hourly)
  const current = currentIndex < 0 ? null : calculateRollingCpcbAqi(hourly, currentIndex)
  if (!current) {
    throw new Error(
      "Not enough recent pollutant readings to calculate a CPCB-style AQI. Try again after data is available.",
    )
  }

  let weather = null
  let weatherStatus: "available" | "unavailable" = "available"
  try {
    weather = await fetchOpenMeteoWeather(location.latitude, location.longitude)
    if (!weather) weatherStatus = "unavailable"
  } catch {
    weatherStatus = "unavailable"
  }

  const healthAssessment = getHealthAssessment(current.aqi, current.primaryPollutant.name, weather)
  const timestamp = hourly[currentIndex].timestamp
  return {
    location: location.displayName,
    requested_location: locationName,
    coordinates: { latitude: location.latitude, longitude: location.longitude },
    location_resolution: location.resolution,
    timestamp,
    data_source: "Open-Meteo CAMS model estimate",
    aqi_standard: "CPCB India AQI calculation method (estimated; not a CPCB station reading)",
    data_quality: "model_estimate",
    air_quality: {
      aqi: current.aqi,
      category: healthAssessment.risk_level,
      pm25: current.pm25,
      pm10: current.pm10,
      no2: current.no2,
      so2: current.so2,
      co: current.co,
      o3: current.o3,
      primary_pollutant: current.primaryPollutant,
      sub_indices: current.subIndices,
      averaging_samples: current.sampleCounts,
    },
    weather,
    weather_status: weatherStatus,
    health_assessment: healthAssessment,
  }
}
