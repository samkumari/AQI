"use client"

import { useState, useEffect, useCallback, useRef } from "react"

interface AirQualityData {
  location: string
  timestamp: string
  air_quality: {
    aqi: number
    pm25: number | null
    pm10: number | null
    no2: number | null
    so2: number | null
    co: number | null
    o3: number | null
  }
  weather: {
    temperature: number | null
    humidity: number | null
    wind_speed: number | null
    wind_direction: number | null
    pressure: number | null
  } | null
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
  enabled?: boolean
  autoRefresh?: boolean
  refreshInterval?: number
  enableWebSocket?: boolean
}

export function useAirQuality({
  location,
  coordinates,
  enabled = true,
  autoRefresh = true,
  refreshInterval = 5 * 60 * 1000, // 5 minutes
  enableWebSocket = false, // Disabled WebSocket for Next.js environment
}: UseAirQualityOptions) {
  const [data, setData] = useState<AirQualityData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const fetchData = useCallback(
    async (showLoading = true) => {
      if (!enabled) return

      try {
        if (showLoading) setLoading(true)
        setError(null)

        let url = `/api/current-air-quality/${encodeURIComponent(location)}`
        if (coordinates) {
          url += `?lat=${coordinates.lat}&lon=${coordinates.lon}`
        }

        const response = await fetch(url)

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const result = await response.json()

        if (result.status === "success") {
          setData(result.data)
          setIsConnected(true)
          setLastUpdated(new Date())
        } else {
          throw new Error(result.message || "Failed to fetch data")
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error occurred"
        setError(errorMessage)
        setIsConnected(false)
        console.error("Error fetching air quality data:", errorMessage)
      } finally {
        if (showLoading) setLoading(false)
      }
    },
    [location, coordinates, enabled],
  )

  const refresh = useCallback(async () => {
    await fetchData(false) // Don't show loading spinner for manual refresh
  }, [fetchData])

  const forceRefresh = useCallback(async () => {
    await fetchData(true)
  }, [fetchData])

  // Initial data fetch and setup
  useEffect(() => {
    if (!enabled) {
      setLoading(true)
      return
    }
    fetchData()
  }, [enabled, fetchData])

  useEffect(() => {
    if (!enabled || !autoRefresh) return

    intervalRef.current = setInterval(() => {
      fetchData(false) // Background refresh without loading state
    }, refreshInterval)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [enabled, autoRefresh, refreshInterval, fetchData])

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
