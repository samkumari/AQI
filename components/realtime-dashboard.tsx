"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Wifi, Activity, AlertTriangle, TrendingUp, TrendingDown } from "lucide-react"

interface RealtimeData {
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
    pressure: number
  }
  health_assessment: any
}

interface RealtimeAlert {
  type: string
  severity: string
  title: string
  message: string
  timestamp: string
}

interface RealtimeTrends {
  trend: string
  magnitude: number
  current_avg: number
  previous_avg: number
}

interface RealtimeDashboardProps {
  selectedLocation: string
  coordinates?: { lat: number; lon: number }
}

export function RealtimeDashboard({ selectedLocation, coordinates }: RealtimeDashboardProps) {
  const [isConnected, setIsConnected] = useState(false)
  const [realtimeData, setRealtimeData] = useState<RealtimeData | null>(null)
  const [alerts, setAlerts] = useState<RealtimeAlert[]>([])
  const [trends, setTrends] = useState<RealtimeTrends | null>(null)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const fetchRealtimeData = async () => {
    try {
      let url = `/api/current-air-quality/${encodeURIComponent(selectedLocation)}`
      if (coordinates) {
        url += `?lat=${coordinates.lat}&lon=${coordinates.lon}`
      }

      const response = await fetch(url)
      if (!response.ok) {
        setIsConnected(false)
        return
      }

      const result = await response.json()
      if (result.status === "success") {
        setIsConnected(true)
        setRealtimeData(result.data)
        setLastUpdate(new Date())
      }
    } catch (error) {
      setIsConnected(false)
      console.error("Error fetching realtime data:", error)
    }
  }

  const fetchTrends = async () => {
    try {
      const query = new URLSearchParams({ days: "1" })
      if (coordinates) {
        query.set("lat", String(coordinates.lat))
        query.set("lon", String(coordinates.lon))
      }
      const response = await fetch(
        `/api/historical-data/${encodeURIComponent(selectedLocation)}?${query.toString()}`,
      )
      if (!response.ok) {
        setTrends(null)
        return
      }

      const result = await response.json()
      const values: number[] = (result.data?.data || [])
        .map((item: { aqi: number }) => item.aqi)
        .filter((value: number) => Number.isFinite(value))
      if (values.length < 2) {
        setTrends(null)
        return
      }

      const split = Math.max(1, Math.floor(values.length / 2))
      const previous = values.slice(0, split)
      const recent = values.slice(split)
      const average = (items: number[]) => items.reduce((sum, value) => sum + value, 0) / items.length
      const difference = average(recent) - average(previous)
      setTrends({
        trend: difference < -2 ? "improving" : difference > 2 ? "worsening" : "stable",
        magnitude: Math.round(Math.abs(difference)),
        current_avg: average(recent),
        previous_avg: average(previous),
      })
    } catch (error) {
      setTrends(null)
      console.error("Error fetching real-time AQI trend:", error)
    }
  }

  const fetchAlerts = async () => {
    try {
      const response = await fetch(`/api/health-alerts/${encodeURIComponent(selectedLocation)}`)
      if (!response.ok) return

      const result = await response.json()
      if (result.status === "success") {
        setAlerts(Array.isArray(result.data) ? result.data.slice(0, 3) : [])
      }
    } catch (error) {
      console.error("Error fetching alerts:", error)
    }
  }

  useEffect(() => {
    // Initial fetch
    fetchRealtimeData()
    fetchAlerts()
    fetchTrends()

    intervalRef.current = setInterval(() => {
      fetchRealtimeData()
      fetchAlerts()
      fetchTrends()
    }, 5 * 60 * 1000)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [selectedLocation, coordinates?.lat, coordinates?.lon])

  const requestForecast = () => {
    fetchRealtimeData()
    fetchAlerts()
    fetchTrends()
  }

  const getConnectionStatus = () => {
    return (
      <div className="flex items-center gap-2 text-green-500">
        <Wifi className="h-4 w-4" />
        <span className="text-sm">Model source online</span>
      </div>
    )
  }

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "improving":
        return <TrendingDown className="h-4 w-4 text-green-500" />
      case "worsening":
        return <TrendingUp className="h-4 w-4 text-red-500" />
      default:
        return <Activity className="h-4 w-4 text-muted-foreground" />
    }
  }

  const getAQIColor = (aqi: number) => {
    if (aqi <= 50) return "text-green-500"
    if (aqi <= 100) return "text-lime-600"
    if (aqi <= 200) return "text-yellow-600"
    if (aqi <= 300) return "text-orange-600"
    if (aqi <= 400) return "text-red-600"
    return "text-purple-700"
  }

  return (
    <div className="space-y-6">
      {/* Connection Status */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Real-time Monitoring</CardTitle>
              <CardDescription>
                Modeled air quality for {selectedLocation} • CPCB India AQI method; not an official station reading
              </CardDescription>
            </div>
            <div className="flex items-center gap-4">
              {getConnectionStatus()}
              <Button variant="outline" size="sm" onClick={requestForecast}>
                Refresh data
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {lastUpdate && (
            <p className="text-sm text-muted-foreground">Last updated: {lastUpdate.toLocaleTimeString()}</p>
          )}
        </CardContent>
      </Card>

      {/* Real-time Data */}
      {realtimeData && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Current AQI */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Current AQI</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className={`text-3xl font-bold ${getAQIColor(realtimeData.air_quality.aqi)}`}>
                  {realtimeData.air_quality.aqi}
                </div>
                <Badge variant="outline">{realtimeData.health_assessment?.risk_level || "Moderate"}</Badge>
              </div>
            </CardContent>
          </Card>

          {/* Trends */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">24h Trend</CardTitle>
            </CardHeader>
            <CardContent>
              {trends && trends.trend !== "insufficient_data" ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    {getTrendIcon(trends.trend)}
                    <span className="font-semibold capitalize">{trends.trend}</span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {trends.magnitude > 0 &&
                      `${trends.trend === "improving" ? "↓" : trends.trend === "worsening" ? "↑" : "±"}${trends.magnitude} CPCB-style AQI points`}
                  </div>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">Calculating trends...</div>
              )}
            </CardContent>
          </Card>

          {/* Primary Pollutant */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Primary Pollutant</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="font-semibold">
                  {realtimeData.health_assessment?.primary_pollutant?.name || "PM2.5"}
                </div>
                <div className="text-sm text-muted-foreground">{realtimeData.air_quality.pm25} μg/m³</div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Real-time Alerts */}
      {alerts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Live Alerts</CardTitle>
            <CardDescription>Recent air quality alerts and notifications</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {alerts.map((alert, index) => (
                <Alert key={index} variant={alert.severity === "high" ? "destructive" : "default"}>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="flex items-center justify-between">
                      <div>
                        <strong>{alert.title}</strong>
                        <p className="text-sm mt-1">{alert.message}</p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {new Date(alert.timestamp).toLocaleTimeString()}
                      </Badge>
                    </div>
                  </AlertDescription>
                </Alert>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
