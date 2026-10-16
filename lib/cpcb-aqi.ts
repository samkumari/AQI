export type PollutantName = "pm25" | "pm10" | "no2" | "so2" | "co" | "o3"

export interface PollutantValues {
  pm25: number | null
  pm10: number | null
  no2: number | null
  so2: number | null
  co: number | null
  o3: number | null
}

export interface WeatherValues {
  temperature: number | null
  humidity: number | null
  wind_speed: number | null
  wind_direction: number | null
  pressure: number | null
}

export interface HourlyAirQuality extends PollutantValues {
  timestamp: string
}

interface Breakpoint {
  concentrationLow: number
  concentrationHigh: number
  indexLow: number
  indexHigh: number
}

const BREAKPOINTS: Record<PollutantName, Breakpoint[]> = {
  pm25: [
    { concentrationLow: 0, concentrationHigh: 30, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 31, concentrationHigh: 60, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 61, concentrationHigh: 90, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 91, concentrationHigh: 120, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 121, concentrationHigh: 250, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 251, concentrationHigh: 500, indexLow: 401, indexHigh: 500 },
  ],
  pm10: [
    { concentrationLow: 0, concentrationHigh: 50, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 51, concentrationHigh: 100, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 101, concentrationHigh: 250, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 251, concentrationHigh: 350, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 351, concentrationHigh: 430, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 431, concentrationHigh: 600, indexLow: 401, indexHigh: 500 },
  ],
  no2: [
    { concentrationLow: 0, concentrationHigh: 40, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 41, concentrationHigh: 80, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 81, concentrationHigh: 180, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 181, concentrationHigh: 280, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 281, concentrationHigh: 400, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 401, concentrationHigh: 800, indexLow: 401, indexHigh: 500 },
  ],
  so2: [
    { concentrationLow: 0, concentrationHigh: 40, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 41, concentrationHigh: 80, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 81, concentrationHigh: 380, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 381, concentrationHigh: 800, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 801, concentrationHigh: 1600, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 1601, concentrationHigh: 2000, indexLow: 401, indexHigh: 500 },
  ],
  co: [
    { concentrationLow: 0, concentrationHigh: 1, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 1.1, concentrationHigh: 2, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 2.1, concentrationHigh: 10, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 10.1, concentrationHigh: 17, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 17.1, concentrationHigh: 34, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 34.1, concentrationHigh: 50, indexLow: 401, indexHigh: 500 },
  ],
  o3: [
    { concentrationLow: 0, concentrationHigh: 50, indexLow: 0, indexHigh: 50 },
    { concentrationLow: 51, concentrationHigh: 100, indexLow: 51, indexHigh: 100 },
    { concentrationLow: 101, concentrationHigh: 168, indexLow: 101, indexHigh: 200 },
    { concentrationLow: 169, concentrationHigh: 208, indexLow: 201, indexHigh: 300 },
    { concentrationLow: 209, concentrationHigh: 748, indexLow: 301, indexHigh: 400 },
    { concentrationLow: 749, concentrationHigh: 1000, indexLow: 401, indexHigh: 500 },
  ],
}

const POLLUTANT_LABELS: Record<PollutantName, string> = {
  pm25: "PM2.5",
  pm10: "PM10",
  no2: "NO₂",
  so2: "SO₂",
  co: "CO",
  o3: "O₃",
}

export function getCpcbCategory(aqi: number): string {
  if (aqi <= 50) return "Good"
  if (aqi <= 100) return "Satisfactory"
  if (aqi <= 200) return "Moderate"
  if (aqi <= 300) return "Poor"
  if (aqi <= 400) return "Very Poor"
  return "Severe"
}

export function calculateSubIndex(pollutant: PollutantName, value: number | null): number | null {
  if (value === null || !Number.isFinite(value) || value < 0) return null

  const concentration = pollutant === "co" ? Math.floor(value * 10) / 10 : Math.floor(value)
  const range = BREAKPOINTS[pollutant].find(
    (item) => concentration >= item.concentrationLow && concentration <= item.concentrationHigh,
  )
  if (range) {
    const index =
      ((range.indexHigh - range.indexLow) / (range.concentrationHigh - range.concentrationLow)) *
        (concentration - range.concentrationLow) +
      range.indexLow
    return Math.max(0, Math.min(500, Math.round(index)))
  }

  return concentration > BREAKPOINTS[pollutant][BREAKPOINTS[pollutant].length - 1].concentrationHigh
    ? 500
    : null
}

export function calculateCpcbAqi(pollutants: PollutantValues) {
  const subIndices = Object.fromEntries(
    (Object.keys(BREAKPOINTS) as PollutantName[]).flatMap((pollutant) => {
      const index = calculateSubIndex(pollutant, pollutants[pollutant])
      return index === null ? [] : [[pollutant, index]]
    }),
  ) as Partial<Record<PollutantName, number>>

  const available = Object.entries(subIndices) as [PollutantName, number][]
  const hasParticulateMatter = subIndices.pm25 !== undefined || subIndices.pm10 !== undefined
  if (available.length < 3 || !hasParticulateMatter) return null

  const primary = available.reduce((highest, current) => (current[1] > highest[1] ? current : highest))
  return {
    aqi: primary[1],
    primaryPollutant: { name: POLLUTANT_LABELS[primary[0]], key: primary[0], subIndex: primary[1] },
    subIndices,
  }
}

function mean(values: Array<number | null>): number | null {
  const present = values.filter((value): value is number => value !== null && Number.isFinite(value))
  if (present.length === 0) return null
  return present.reduce((total, value) => total + value, 0) / present.length
}

export function calculateRollingCpcbAqi(
  measurements: HourlyAirQuality[],
  index: number,
): (PollutantValues & ReturnType<typeof calculateCpcbAqi> & { sampleCounts: Record<string, number> }) | null {
  const dayWindow = measurements.slice(Math.max(0, index - 23), index + 1)
  const eightHourWindow = measurements.slice(Math.max(0, index - 7), index + 1)
  const average = (window: HourlyAirQuality[], pollutant: PollutantName, minimumSamples: number) => {
    const values = window.map((item) => item[pollutant])
    const count = values.filter((value) => value !== null && Number.isFinite(value)).length
    return { value: count >= minimumSamples ? mean(values) : null, count }
  }

  const pm25 = average(dayWindow, "pm25", 16)
  const pm10 = average(dayWindow, "pm10", 16)
  const no2 = average(dayWindow, "no2", 16)
  const so2 = average(dayWindow, "so2", 16)
  const co = average(eightHourWindow, "co", 6)
  const o3 = average(eightHourWindow, "o3", 6)
  const pollutants: PollutantValues = {
    pm25: pm25.value,
    pm10: pm10.value,
    no2: no2.value,
    so2: so2.value,
    co: co.value,
    o3: o3.value,
  }
  const result = calculateCpcbAqi(pollutants)
  if (!result) return null

  return {
    ...pollutants,
    ...result,
    sampleCounts: {
      pm25: pm25.count,
      pm10: pm10.count,
      no2: no2.count,
      so2: so2.count,
      co: co.count,
      o3: o3.count,
    },
  }
}

export function getHealthAssessment(
  aqi: number,
  primaryPollutant: string,
  weather?: Partial<WeatherValues> | null,
) {
  const riskLevel = getCpcbCategory(aqi)
  const recommendations =
    aqi <= 50
      ? ["Air quality is good; routine outdoor activities are generally suitable."]
      : aqi <= 100
        ? [
            "Air quality is satisfactory; unusually sensitive people should watch for symptoms.",
            "People with asthma or heart/lung disease should reduce strenuous outdoor activity if symptoms occur.",
          ]
        : aqi <= 200
          ? [
              "Children, older adults, pregnant people, and people with heart or lung disease should limit prolonged outdoor exertion.",
              "Keep prescribed reliever medication available and follow your clinician's advice.",
            ]
          : aqi <= 300
            ? [
                "Everyone should reduce prolonged or strenuous outdoor activity; sensitive groups should avoid outdoor exertion.",
                "If outdoors is unavoidable, use a well-fitting N95/FFP2 respirator; it does not protect against gases.",
                "Close windows during pollution peaks and use a correctly sized particle-filter air cleaner if available.",
              ]
            : aqi <= 400
              ? [
                  "Avoid outdoor exercise; sensitive groups should remain indoors in cleaner air.",
                  "Close windows and run a particle-filter air cleaner if available; use a well-fitting N95/FFP2 if going outside is unavoidable.",
                  "Seek medical care for breathing difficulty, chest pain, or severe symptoms.",
                ]
              : [
                  "Avoid outdoor exposure and move activities indoors to cleaner air.",
                  "Keep windows closed and use a particle-filter air cleaner if available.",
                  "Seek urgent medical care for breathing difficulty, chest pain, confusion, or worsening symptoms.",
                ]

  if (primaryPollutant === "PM2.5" || primaryPollutant === "PM10") {
    recommendations.push("Particle pollution is the main driver; a well-fitting N95/FFP2 and indoor particle filtration can reduce exposure.")
  } else if (primaryPollutant === "O₃" || primaryPollutant === "NO₂" || primaryPollutant === "SO₂") {
    recommendations.push("A gaseous pollutant is the main driver; particle masks do not filter gases, so reduce outdoor exertion and avoid high-traffic areas.")
  }

  if (weather?.temperature !== null && weather?.temperature !== undefined && weather.temperature >= 40) {
    recommendations.push("Extreme heat is also present (40°C or higher); avoid midday exertion, seek shade, and drink water regularly.")
  } else if (
    weather?.temperature !== null &&
    weather?.temperature !== undefined &&
    weather.temperature >= 35 &&
    weather.humidity !== null &&
    weather.humidity !== undefined &&
    weather.humidity >= 70
  ) {
    recommendations.push("Hot, humid conditions can increase heat stress; reduce midday exertion, seek shade, and drink water regularly.")
  }

  if (aqi >= 101 && weather?.wind_speed !== null && weather?.wind_speed !== undefined && weather.wind_speed < 1.5) {
    recommendations.push("Light winds may limit pollutant dispersion; recheck conditions before extended outdoor activity.")
  }

  return {
    risk_level: riskLevel,
    recommendations,
    sensitive_groups_warning: aqi > 100,
    outdoor_activity_recommendation:
      aqi <= 50
        ? "Outdoor activity is generally suitable."
        : aqi <= 100
          ? "Most people can continue usual activities; sensitive individuals should monitor symptoms."
          : aqi <= 200
            ? "Sensitive groups should limit prolonged outdoor exertion."
            : aqi <= 300
              ? "Everyone should reduce prolonged outdoor exertion."
              : "Avoid outdoor exertion and seek cleaner indoor air.",
    primary_pollutant: { name: primaryPollutant },
    basis: "CPCB India AQI bands; exposure guidance is general and not a medical diagnosis.",
  }
}
