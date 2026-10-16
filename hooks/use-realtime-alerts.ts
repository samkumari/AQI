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
}

export function useRealtimeAlerts(location: string, coordinates?: { lat: number; lon: number }) {
  const [alerts, setAlerts] = useState<RealtimeAlert[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const addAlert = useCallback((alert: Omit<RealtimeAlert, "id" | "dismissed">) => {
    const newAlert: RealtimeAlert = {
      ...alert,
      id: `${Date.now()}-${Math.random()}`,
      dismissed: false,
    }

    setAlerts((prev) => [newAlert, ...prev].slice(0, 10)) // Keep last 10 alerts
    setUnreadCount((prev) => prev + 1)
  }, [])

  const dismissAlert = useCallback((alertId: string) => {
    setAlerts((prev) => prev.map((alert) => (alert.id === alertId ? { ...alert, dismissed: true } : alert)))
  }, [])

  const markAllAsRead = useCallback(() => {
    setUnreadCount(0)
  }, [])

  const clearDismissedAlerts = useCallback(() => {
    setAlerts((prev) => prev.filter((alert) => !alert.dismissed))
  }, [])

  const fetchAlerts = useCallback(async () => {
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
      if (!response.ok) return

      const result = await response.json()
      if (result.status === "success") {
        const alertsArray = Array.isArray(result.data) ? result.data : []
        const newAlerts = alertsArray.filter(
          (alert: RealtimeAlert) => !alerts.some((existing) => existing.id === alert.id),
        )

        if (newAlerts.length > 0) {
          setAlerts((prev) => [...newAlerts, ...prev].slice(0, 10))
          setUnreadCount((prev) => prev + newAlerts.length)
        }
      }
    } catch (error) {
      console.error("Error fetching alerts:", error)
    }
  }, [location, coordinates?.lat, coordinates?.lon, alerts])

  useEffect(() => {
    // Initial fetch
    fetchAlerts()

    intervalRef.current = setInterval(fetchAlerts, 2 * 60 * 1000)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [fetchAlerts])

  return {
    alerts: alerts.filter((alert) => !alert.dismissed),
    allAlerts: alerts,
    unreadCount,
    dismissAlert,
    markAllAsRead,
    clearDismissedAlerts,
  }
}
