"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, Info, Clock } from "lucide-react"

interface HealthAlert {
  type: string
  severity: string
  title: string
  message: string
  timestamp: string
}

interface HealthAlertsProps {
  location: string
  coordinates?: { lat: number; lon: number }
}

export function HealthAlerts({ location, coordinates }: HealthAlertsProps) {
  const [alerts, setAlerts] = useState<HealthAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        setLoading(true)
        setError(null)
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
          const body = await response.json().catch(() => null)
          throw new Error(body?.message || `HTTP error! status: ${response.status}`)
        }

        const result = await response.json()

        if (result.status === "success") {
          const data = result.data
          setAlerts(Array.isArray(data) ? data : Array.isArray(data?.alerts) ? data.alerts : [])
        }
      } catch (error) {
        setError(error instanceof Error ? error.message : "Failed to load health alerts.")
        console.error("Error fetching health alerts:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchAlerts()

    // Refresh alerts every 10 minutes
    const interval = setInterval(fetchAlerts, 10 * 60 * 1000)
    return () => clearInterval(interval)
  }, [location, coordinates?.lat, coordinates?.lon])

  const getAlertIcon = (severity: string) => {
    switch (severity) {
      case "high":
        return <AlertTriangle className="h-4 w-4" />
      case "medium":
        return <AlertTriangle className="h-4 w-4" />
      default:
        return <Info className="h-4 w-4" />
    }
  }

  const getAlertVariant = (severity: string) => {
    switch (severity) {
      case "high":
        return "destructive"
      case "medium":
        return "default"
      default:
        return "default"
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "high":
        return "text-red-500"
      case "medium":
        return "text-orange-500"
      default:
        return "text-blue-500"
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Health Alerts</CardTitle>
          <CardDescription>Precautions for current modeled air quality and weather</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Health Alerts</CardTitle>
        <CardDescription>Current conditions for {location}</CardDescription>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <div className="text-center py-8">
            <div className={error ? "text-destructive mb-2" : "text-green-500 mb-2"}>
              <Info className="h-8 w-8 mx-auto" />
            </div>
            <p className="text-sm text-muted-foreground">{error || "No active health alerts for current conditions."}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {alerts.map((alert, index) => (
              <Alert key={index} variant={getAlertVariant(alert.severity)}>
                <div className="flex items-start gap-3">
                  <div className={getSeverityColor(alert.severity)}>{getAlertIcon(alert.severity)}</div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-semibold text-sm">{alert.title}</h4>
                      <Badge variant="outline" className="text-xs">
                        {alert.type === "forecast" ? "Forecast" : "Current"}
                      </Badge>
                      <Badge variant="secondary" className={`text-xs ${getSeverityColor(alert.severity)}`}>
                        {alert.severity.toUpperCase()}
                      </Badge>
                    </div>
                    <AlertDescription className="text-sm">{alert.message}</AlertDescription>
                    <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {new Date(alert.timestamp).toLocaleString()}
                    </div>
                  </div>
                </div>
              </Alert>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
