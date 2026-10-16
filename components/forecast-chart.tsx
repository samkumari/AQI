"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts"
import { TrendingUp } from "lucide-react"

interface ForecastChartProps {
  location: string
  coordinates?: { lat: number; lon: number }
}

interface ForecastData {
  timestamp: string
  predicted_aqi: number
  health_assessment: {
    risk_level: string
    recommendations: string[]
  }
}

export function ForecastChart({ location, coordinates }: ForecastChartProps) {
  const [data, setData] = useState<ForecastData[]>([])
  const [loading, setLoading] = useState(true)
  const [forecastHours, setForecastHours] = useState("72") // 3 days default
  const [viewMode, setViewMode] = useState<"hourly" | "daily">("daily")

  useEffect(() => {
    const fetchForecastData = async () => {
      try {
        setLoading(true)
        const query = new URLSearchParams({ hours: forecastHours })
        if (coordinates) {
          query.set("lat", String(coordinates.lat))
          query.set("lon", String(coordinates.lon))
        }
        const response = await fetch(`/api/forecast/${encodeURIComponent(location)}?${query.toString()}`)

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const result = await response.json()

        if (result.status === "success" && result.data.forecasts) {
          const formattedData = result.data.forecasts.map((item: any) => {
            const timestamp = new Date(item.timestamp)
            return {
              timestamp: item.timestamp,
              displayTime: timestamp.toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              }),
              displayDate: timestamp.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric'
              }),
              predicted_aqi: item.predicted_aqi,
              health_assessment: item.health_assessment,
              risk_level: item.health_assessment.risk_level,
              recommendations: item.health_assessment.recommendations
            }
          })
          setData(formattedData)
        }
      } catch (error) {
        console.error("Error fetching forecast data:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchForecastData()
  }, [location, forecastHours, coordinates?.lat, coordinates?.lon])

  // Group data by day for daily view
  const getDailyData = () => {
    if (viewMode !== "daily" || data.length === 0) return data

    const dailyGroups: { [key: string]: typeof data } = {}

    data.forEach(item => {
      const date = new Date(item.timestamp).toLocaleDateString()
      if (!dailyGroups[date]) {
        dailyGroups[date] = []
      }
      dailyGroups[date].push(item)
    })

    return Object.entries(dailyGroups).map(([date, items]) => ({
      timestamp: items[0].timestamp,
      displayTime: items[0].displayDate,
      displayDate: items[0].displayDate,
      predicted_aqi: Math.round(items.reduce((sum, item) => sum + item.predicted_aqi, 0) / items.length),
      health_assessment: items[0].health_assessment,
      risk_level: items[0].risk_level,
      recommendations: items[0].recommendations,
      min_aqi: Math.min(...items.map(i => i.predicted_aqi)),
      max_aqi: Math.max(...items.map(i => i.predicted_aqi))
    }))
  }

  const displayData = viewMode === "daily" ? getDailyData() : data

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Air Quality Forecast</CardTitle>
          <CardDescription>Open-Meteo CAMS forecast using the CPCB India AQI method for {location}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-96 flex items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              <p className="text-sm text-muted-foreground">Generating {forecastHours}h forecast...</p>
            </div>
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
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Air Quality Forecast
            </CardTitle>
            <CardDescription>
              Modeled forecast for {location}; CPCB India AQI method. Not an official station forecast.
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary">CPCB India method</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4 mb-6 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Period:</label>
            <Select value={forecastHours} onValueChange={setForecastHours}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24">1 Day</SelectItem>
                <SelectItem value="48">2 Days</SelectItem>
                <SelectItem value="72">3 Days</SelectItem>
                <SelectItem value="120">5 Days</SelectItem>
                <SelectItem value="168">7 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">View:</label>
            <Select value={viewMode} onValueChange={(v) => setViewMode(v as "hourly" | "daily")}>
              <SelectTrigger className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hourly">Hourly</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="h-80 mb-6">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={displayData}>
              <defs>
                <linearGradient id="aqiGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="rgb(var(--chart-1))" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="rgb(var(--chart-1))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" />
              <XAxis
                dataKey="displayTime"
                stroke="rgb(var(--muted-foreground))"
                fontSize={12}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis stroke="rgb(var(--muted-foreground))" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgb(var(--card))",
                  border: "1px solid rgb(var(--border))",
                  borderRadius: "8px",
                  color: "rgb(var(--foreground))",
                }}
                formatter={(value: any) => [`${Math.round(value)} AQI`, "CPCB-style AQI estimate"]}
              />
              <Area
                type="monotone"
                dataKey="predicted_aqi"
                stroke="rgb(var(--chart-1))"
                fillOpacity={1}
                fill="url(#aqiGradient)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Forecast Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center p-4 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-primary">
              {displayData.length > 0 ? Math.round(displayData[0].predicted_aqi) : "--"}
            </div>
            <div className="text-sm text-muted-foreground">
              {viewMode === "daily" ? "Today's Avg AQI" : "Next Hour AQI"}
            </div>
          </div>

          <div className="text-center p-4 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-primary">
              {displayData.length > 0 ? Math.round(displayData[displayData.length - 1].predicted_aqi) : "--"}
            </div>
            <div className="text-sm text-muted-foreground">
              {viewMode === "daily" ? `Day ${displayData.length} Avg AQI` : `${forecastHours}h Forecast AQI`}
            </div>
          </div>

          <div className="text-center p-4 bg-muted/50 rounded-lg">
            <div className="text-lg font-bold text-primary">Not provided</div>
            <div className="text-sm text-muted-foreground">Provider confidence</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
