"use client"

import { useState, useEffect, useCallback, useRef } from "react"

interface RealtimeAlert {
  id: string
  type: string
  severity: "low" | "medium" | "high"
  title: string
  message: string
  timestamp: string
  location: string
  dismissed?: boolean
  read?: boolean
}

export function useRealtimeAlerts(
  location: string,
  coordinates?: { lat: number; lon: number },
  enabled = true,
) {
  const [alerts, setAlerts] = useState<RealtimeAlert[]>([])
  const [error, setError] = useState<string | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const addAlert = useCallback((alert: Omit<RealtimeAlert, "id" | "dismissed">) => {
    const newAlert: RealtimeAlert = {
      ...alert,
      id: `${Date.now()}-${Math.random()}`,
      dismissed: false,
      read: false,
    }

    setAlerts((prev) => [newAlert, ...prev].slice(0, 10))
  }, [])

  const dismissAlert = useCallback((alertId: string) => {
    setAlerts((prev) => prev.map((alert) => (alert.id === alertId ? { ...alert, dismissed: true } : alert)))
  }, [])

  const markAllAsRead = useCallback(() => {
    setAlerts((prev) => prev.map((alert) => ({ ...alert, read: true })))
  }, [])

  const clearDismissedAlerts = useCallback(() => {
    setAlerts((prev) => prev.filter((alert) => !alert.dismissed))
  }, [])

  const fetchAlerts = useCallback(async () => {
    if (!enabled) return

    try {
      const query = new URLSearchParams()
      if (coordinates) {
        query.set("lat", String(coordinates.lat))
        query.set("lon", String(coordinates.lon))
      }
      const queryString = query.toString()
      const response = await fetch(
        `/api/health-alerts/${encodeURIComponent(location)}${queryString ? `?${queryString}` : ""}`,
      )
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.message || `Unable to load notifications (${response.status}).`)
      }

      const result = await response.json()
      if (result.status === "success") {
        const alertsArray = Array.isArray(result.data) ? result.data : []
        setError(null)
        setAlerts((previous) => {
          const known = new Set(
            previous.map((alert) => [alert.location, alert.type, alert.severity, alert.title, alert.message].join("|")),
          )
          const newAlerts = alertsArray
            .map((alert: RealtimeAlert) => ({
              ...alert,
              id: [alert.location, alert.type, alert.severity, alert.title, alert.message].join("|"),
              read: false,
              dismissed: false,
            }))
            .filter((alert: RealtimeAlert) => !known.has(alert.id))
          return [...newAlerts, ...previous].slice(0, 10)
        })
      } else {
        throw new Error(result.message || "Unable to load notifications.")
      }
    } catch (fetchError) {
      const message = fetchError instanceof Error ? fetchError.message : "Unable to load notifications."
      setError(message)
      console.error("Error fetching alerts:", message)
    }
  }, [location, coordinates?.lat, coordinates?.lon, enabled])

  useEffect(() => {
    if (!enabled) return

    // Initial fetch
    fetchAlerts()

    intervalRef.current = setInterval(fetchAlerts, 2 * 60 * 1000)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [enabled, fetchAlerts])

  return {
    alerts: alerts.filter((alert) => !alert.dismissed),
    allAlerts: alerts,
    unreadCount: alerts.filter((alert) => !alert.dismissed && !alert.read).length,
    error,
    dismissAlert,
    markAllAsRead,
    clearDismissedAlerts,
  }
}
