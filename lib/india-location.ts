export interface Coordinates {
  latitude: number
  longitude: number
}

export interface ResolvedLocation extends Coordinates {
  displayName: string
  resolution: "coordinates" | "known-region" | "geocoded"
}

const KNOWN_LOCATIONS: Record<string, Coordinates> = {
  delhi: { latitude: 28.6139, longitude: 77.209 },
  "new delhi": { latitude: 28.6139, longitude: 77.209 },
  mumbai: { latitude: 19.076, longitude: 72.8777 },
  bangalore: { latitude: 12.9716, longitude: 77.5946 },
  bengaluru: { latitude: 12.9716, longitude: 77.5946 },
  chennai: { latitude: 13.0827, longitude: 80.2707 },
  kolkata: { latitude: 22.5726, longitude: 88.3639 },
  hyderabad: { latitude: 17.385, longitude: 78.4867 },
  pune: { latitude: 18.5204, longitude: 73.8567 },
  ahmedabad: { latitude: 23.0225, longitude: 72.5714 },
  jaipur: { latitude: 26.9124, longitude: 75.7873 },
  lucknow: { latitude: 26.8467, longitude: 80.9462 },
  amaravati: { latitude: 16.5062, longitude: 80.648 },
  itanagar: { latitude: 27.0844, longitude: 93.6053 },
  dispur: { latitude: 26.1433, longitude: 91.7898 },
  patna: { latitude: 25.5941, longitude: 85.1376 },
  raipur: { latitude: 21.2514, longitude: 81.6296 },
  panaji: { latitude: 15.4909, longitude: 73.8278 },
  gandhinagar: { latitude: 23.2156, longitude: 72.6369 },
  chandigarh: { latitude: 30.7333, longitude: 76.7794 },
  shimla: { latitude: 31.1048, longitude: 77.1734 },
  ranchi: { latitude: 23.3441, longitude: 85.3096 },
  thiruvananthapuram: { latitude: 8.5241, longitude: 76.9366 },
  bhopal: { latitude: 23.2599, longitude: 77.4126 },
  imphal: { latitude: 24.817, longitude: 93.9368 },
  shillong: { latitude: 25.5788, longitude: 91.8933 },
  aizawl: { latitude: 23.7271, longitude: 92.7176 },
  kohima: { latitude: 25.6751, longitude: 94.1086 },
  bhubaneswar: { latitude: 20.2961, longitude: 85.8245 },
  gangtok: { latitude: 27.3389, longitude: 88.6065 },
  agartala: { latitude: 23.8315, longitude: 91.2868 },
  dehradun: { latitude: 30.3165, longitude: 78.0322 },
  portblair: { latitude: 11.6234, longitude: 92.7265 },
  daman: { latitude: 20.3974, longitude: 72.8328 },
  srinagar: { latitude: 34.0837, longitude: 74.7973 },
  leh: { latitude: 34.1526, longitude: 77.577 },
  kavaratti: { latitude: 10.5669, longitude: 72.642 },
  puducherry: { latitude: 11.9416, longitude: 79.8083 },
}

const REGION_CENTERS: Record<string, Coordinates> = {
  "andhra pradesh": { latitude: 16.5062, longitude: 80.648 },
  "arunachal pradesh": { latitude: 27.0844, longitude: 93.6053 },
  assam: { latitude: 26.1433, longitude: 91.7898 },
  bihar: { latitude: 25.5941, longitude: 85.1376 },
  chhattisgarh: { latitude: 21.2514, longitude: 81.6296 },
  goa: { latitude: 15.4909, longitude: 73.8278 },
  gujarat: { latitude: 23.2156, longitude: 72.6369 },
  haryana: { latitude: 29.0588, longitude: 76.0856 },
  "himachal pradesh": { latitude: 31.1048, longitude: 77.1734 },
  jharkhand: { latitude: 23.3441, longitude: 85.3096 },
  karnataka: { latitude: 15.3173, longitude: 75.7139 },
  kerala: { latitude: 8.5241, longitude: 76.9366 },
  "madhya pradesh": { latitude: 23.2599, longitude: 77.4126 },
  maharashtra: { latitude: 19.076, longitude: 72.8777 },
  manipur: { latitude: 24.817, longitude: 93.9368 },
  meghalaya: { latitude: 25.5788, longitude: 91.8933 },
  mizoram: { latitude: 23.7271, longitude: 92.7176 },
  nagaland: { latitude: 25.6751, longitude: 94.1086 },
  odisha: { latitude: 20.2961, longitude: 85.8245 },
  punjab: { latitude: 31.1471, longitude: 75.3412 },
  rajasthan: { latitude: 26.9124, longitude: 75.7873 },
  sikkim: { latitude: 27.3389, longitude: 88.6065 },
  "tamil nadu": { latitude: 13.0827, longitude: 80.2707 },
  telangana: { latitude: 17.385, longitude: 78.4867 },
  tripura: { latitude: 23.8315, longitude: 91.2868 },
  "uttar pradesh": { latitude: 26.8467, longitude: 80.9462 },
  uttarakhand: { latitude: 30.3165, longitude: 78.0322 },
  "west bengal": { latitude: 22.5726, longitude: 88.3639 },
  "andaman and nicobar islands": { latitude: 11.6234, longitude: 92.7265 },
  chandigarh: { latitude: 30.7333, longitude: 76.7794 },
  "dadra and nagar haveli and daman and diu": { latitude: 20.3974, longitude: 72.8328 },
  "jammu and kashmir": { latitude: 34.0837, longitude: 74.7973 },
  ladakh: { latitude: 34.1526, longitude: 77.577 },
  lakshadweep: { latitude: 10.5669, longitude: 72.642 },
  "puducherry": { latitude: 11.9416, longitude: 79.8083 },
}

function normalizeLocation(value: string): string {
  return value
    .toLocaleLowerCase("en-IN")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export class LocationNotFoundError extends Error {}

export async function resolveIndiaLocation(
  locationName: string,
  latitude?: string | null,
  longitude?: string | null,
): Promise<ResolvedLocation> {
  if ((latitude && !longitude) || (!latitude && longitude)) {
    throw new Error("Both latitude and longitude are required.")
  }

  if (latitude && longitude) {
    const lat = Number(latitude)
    const lon = Number(longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      throw new Error("Latitude or longitude is outside the valid range.")
    }
    return { latitude: lat, longitude: lon, displayName: locationName, resolution: "coordinates" }
  }

  const normalized = normalizeLocation(locationName.split(",")[0] || locationName)
  const knownCoordinates = KNOWN_LOCATIONS[normalized] || REGION_CENTERS[normalized]
  if (knownCoordinates) {
    return {
      ...knownCoordinates,
      displayName: locationName,
      resolution: REGION_CENTERS[normalized] ? "known-region" : "known-region",
    }
  }

  const url = new URL("https://geocoding-api.open-meteo.com/v1/search")
  url.searchParams.set("name", locationName)
  url.searchParams.set("count", "10")
  url.searchParams.set("language", "en")
  url.searchParams.set("format", "json")
  url.searchParams.set("countryCode", "IN")

  const response = await fetch(url, { next: { revalidate: 86400 } })
  if (!response.ok) {
    throw new Error(`India location lookup failed (HTTP ${response.status}).`)
  }

  const result = (await response.json()) as {
    results?: Array<{
      name?: string
      admin1?: string
      country_code?: string
      latitude?: number
      longitude?: number
    }>
  }
  const match = result.results?.find(
    (entry) =>
      entry.country_code === "IN" &&
      Number.isFinite(entry.latitude) &&
      Number.isFinite(entry.longitude),
  )
  if (!match || match.latitude === undefined || match.longitude === undefined) {
    throw new LocationNotFoundError(
      `No Indian city or district matched "${locationName}". Enter a city, district, state, or coordinates.`,
    )
  }

  return {
    latitude: match.latitude,
    longitude: match.longitude,
    displayName: [match.name, match.admin1].filter(Boolean).join(", "),
    resolution: "geocoded",
  }
}
