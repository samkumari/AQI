"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { RefreshCw, TrendingUp, TrendingDown } from "lucide-react"

interface AirQualityChartProps {
  location: string
  coordinates?: { lat: number; lon: number }
}

interface HistoricalData {
  timestamp: string
  aqi: number
  pm25: number | null
  pm10: number | null
}

export function AirQualityChart({ location, coordinates }: AirQualityChartProps) {
  const [data, setData] = useState<HistoricalData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [timeRange, setTimeRange] = useState<"24h" | "7d" | "30d">("7d")

  const fetchHistoricalData = useCallback(
    async (showLoading = true) => {
      try {
        if (showLoading) setLoading(true)
        setError(null)

        const days = timeRange === "24h" ? 1 : timeRange === "7d" ? 7 : 30
        const query = new URLSearchParams({ days: String(days) })
        if (coordinates) {
          query.set("lat", String(coordinates.lat))
          query.set("lon", String(coordinates.lon))
        }
        const response = await fetch(`/api/historical-data/${encodeURIComponent(location)}?${query.toString()}`)

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const result = await response.json()

        if (result.status === "success") {
          const formattedData = result.data.data.map((item: any) => ({
            timestamp:
              timeRange === "24h"
                ? new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                : new Date(item.timestamp).toLocaleDateString(),
            aqi: item.aqi,
            pm25: item.pm25,
            pm10: item.pm10,
          }))
          setData(formattedData)
        } else {
          throw new Error(result.message || "Failed to fetch historical data")
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error occurred"
        setError(errorMessage)
        console.error("Error fetching historical data:", errorMessage)
      } finally {
        if (showLoading) setLoading(false)
      }
    },
    [location, timeRange, coordinates?.lat, coordinates?.lon],
  )

  useEffect(() => {
    fetchHistoricalData()
  }, [fetchHistoricalData])

  const getTrend = () => {
    if (data.length < 2) return null

    const recent = data.slice(-3).reduce((sum, item) => sum + item.aqi, 0) / 3
    const older = data.slice(0, 3).reduce((sum, item) => sum + item.aqi, 0) / 3

    const change = recent - older
    const percentChange = ((change / older) * 100).toFixed(1)

    return {
      direction: change > 0 ? "up" : "down",
      change: Math.abs(change).toFixed(1),
      percentChange: Math.abs(Number.parseFloat(percentChange)),
    }
  }

  const trend = getTrend()

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Air Quality Trend</CardTitle>
          <CardDescription>Historical AQI and pollutant levels</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Air Quality Trend</CardTitle>
          <CardDescription>Historical AQI and pollutant levels</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-80 flex items-center justify-center flex-col gap-4">
            <p className="text-sm text-muted-foreground text-center">{error}</p>
            <Button variant="outline" size="sm" onClick={() => fetchHistoricalData()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Air Quality Trend</CardTitle>
            <CardDescription>Historical AQI and pollutant levels for {location}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {trend && (
              <Badge variant="outline" className="flex items-center gap-1">
                {trend.direction === "up" ? (
                  <TrendingUp className="h-3 w-3 text-red-500" />
                ) : (
                  <TrendingDown className="h-3 w-3 text-green-500" />
                )}
                {trend.percentChange}%
              </Badge>
            )}

            <div className="flex rounded-md border">
              {(["24h", "7d", "30d"] as const).map((range) => (
                <Button
                  key={range}
                  variant={timeRange === range ? "default" : "ghost"}
                  size="sm"
                  className="rounded-none first:rounded-l-md last:rounded-r-md"
                  onClick={() => setTimeRange(range)}
                >
                  {range}
                </Button>
              ))}
            </div>

            <Button variant="outline" size="sm" onClick={() => fetchHistoricalData(false)}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" />
              <XAxis dataKey="timestamp" stroke="rgb(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="rgb(var(--muted-foreground))" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgb(var(--card))",
                  border: "1px solid rgb(var(--border))",
                  borderRadius: "8px",
                  color: "rgb(var(--foreground))",
                }}
              />
              <Line
                type="monotone"
                dataKey="aqi"
                stroke="rgb(var(--chart-1))"
                strokeWidth={2}
                name="AQI"
                dot={{ fill: "rgb(var(--chart-1))", strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: "rgb(var(--chart-1))", strokeWidth: 2 }}
              />
              <Line
                type="monotone"
                dataKey="pm25"
                stroke="rgb(var(--chart-2))"
                strokeWidth={2}
                name="PM2.5"
                dot={{ fill: "rgb(var(--chart-2))", strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: "rgb(var(--chart-2))", strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
