"use client"

import { useState, useEffect, useCallback, useRef } from "react"

interface AirQualityData {
  location: string
  timestamp: string
  air_quality: {
    aqi: number
    pm25: number
    pm10: number
    no2: number
    so2: number
    co: number
    o3: number
  }
  weather: {
    temperature: number
    humidity: number
    wind_speed: number
    wind_direction: number
    pressure: number
  }
  health_assessment: {
    risk_level: string
    recommendations: string[]
    sensitive_groups_warning: boolean
    outdoor_activity_recommendation: string
  }
}

interface UseAirQualityOptions {
  location: string
  coordinates?: { lat: number; lon: number }
  autoRefresh?: boolean
  refreshInterval?: number
  enableWebSocket?: boolean
}

export function useAirQuality({
  location,
  coordinates,
  autoRefresh = true,
  refreshInterval = 5 * 60 * 1000, // 5 minutes
  enableWebSocket = false, // Disabled WebSocket for Next.js environment
}: UseAirQualityOptions) {
  const [data, setData] = useState<AirQualityData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [isConnected, setIsConnected] = useState(true) // Always connected in Next.js

  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const lat = coordinates?.lat
  const lon = coordinates?.lon

  const fetchData = useCallback(
    async (showLoading = true) => {
      try {
        if (showLoading) setLoading(true)
        setError(null)

        let url = `/api/current-air-quality/${encodeURIComponent(location)}`
        if (lat !== undefined && lon !== undefined) {
          url += `?lat=${lat}&lon=${lon}`
        }

        const response = await fetch(url)

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const result = await response.json()

        if (result.status === "success") {
          setData(result.data)
          setLastUpdated(new Date())
        } else {
          throw new Error(result.message || "Failed to fetch data")
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error occurred"
        setError(errorMessage)
        console.error("Error fetching air quality data:", errorMessage)
      } finally {
        if (showLoading) setLoading(false)
      }
    },
    [location, lat, lon],
  )

  const refresh = useCallback(async () => {
    await fetchData(false) // Don't show loading spinner for manual refresh
  }, [fetchData])

  const forceRefresh = useCallback(async () => {
    await fetchData(true)
  }, [fetchData])

  // Initial data fetch and setup
  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!autoRefresh) return

    intervalRef.current = setInterval(() => {
      fetchData(false) // Background refresh without loading state
    }, refreshInterval)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [autoRefresh, refreshInterval, fetchData])

  return {
    data,
    loading,
    error,
    lastUpdated,
    isConnected,
    refresh,
    forceRefresh,
  }
}
