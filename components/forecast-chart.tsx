"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from "recharts"
import { TrendingUp, Brain, BarChart3 } from "lucide-react"

interface ForecastChartProps {
  location: string
}

interface ForecastData {
  timestamp: string
  predicted_aqi: number
  confidence_score: number
  health_assessment: {
    risk_level: string
    recommendations: string[]
  }
}

export function ForecastChart({ location }: ForecastChartProps) {
  const [data, setData] = useState<ForecastData[]>([])
  const [loading, setLoading] = useState(true)
  const [modelType, setModelType] = useState("arima")  // Changed to ARIMA for faster loading
  const [forecastHours, setForecastHours] = useState("24") // Start with 24h for faster initial load
  const [viewMode, setViewMode] = useState<"hourly" | "daily">("daily")

  useEffect(() => {
    const fetchForecastData = async () => {
      try {
        setLoading(true)
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
        const response = await fetch(
          `${apiUrl}/api/forecast/${location}?hours=${forecastHours}&model=${modelType}`
        )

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
              confidence_score: item.confidence_score * 100, // Convert to percentage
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
  }, [location, modelType, forecastHours])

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
      confidence_score: items.reduce((sum, item) => sum + item.confidence_score, 0) / items.length,
      health_assessment: items[0].health_assessment,
      risk_level: items[0].risk_level,
      recommendations: items[0].recommendations,
      min_aqi: Math.min(...items.map(i => i.predicted_aqi)),
      max_aqi: Math.max(...items.map(i => i.predicted_aqi))
    }))
  }

  const displayData = viewMode === "daily" ? getDailyData() : data

  const getModelIcon = (model: string) => {
    switch (model) {
      case "ensemble":
        return <Brain className="h-4 w-4" />
      case "arima":
        return <TrendingUp className="h-4 w-4" />
      case "lstm":
        return <BarChart3 className="h-4 w-4" />
      default:
        return <Brain className="h-4 w-4" />
    }
  }

  const getModelName = (model: string) => {
    switch (model) {
      case "ensemble":
        return "Ensemble (ARIMA + LSTM)"
      case "arima":
        return "ARIMA Time Series"
      case "lstm":
        return "LSTM Neural Network"
      default:
        return "Ensemble"
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Air Quality Forecast</CardTitle>
          <CardDescription>ML-powered predictions for {location}</CardDescription>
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

  const averageConfidence =
    displayData.length > 0 ? (displayData.reduce((sum, item) => sum + item.confidence_score, 0) / displayData.length).toFixed(1) : "0"

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              {getModelIcon(modelType)}
              Air Quality Forecast
            </CardTitle>
            <CardDescription>
              ML-powered predictions for {location} using {getModelName(modelType)}
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="flex items-center gap-1">
              <span className="text-xs">Confidence:</span>
              <span className="font-semibold">{averageConfidence}%</span>
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4 mb-6 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Model:</label>
            <Select value={modelType} onValueChange={setModelType}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ensemble">Ensemble (ARIMA + LSTM)</SelectItem>
                <SelectItem value="arima">ARIMA Time Series</SelectItem>
                <SelectItem value="lstm">LSTM Neural Network</SelectItem>
              </SelectContent>
            </Select>
          </div>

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
                formatter={(value: any, name: string) => [
                  name === "predicted_aqi" ? `${value} AQI` : `${value.toFixed(1)}%`,
                  name === "predicted_aqi" ? "Predicted AQI" : "Confidence",
                ]}
              />
              <Area
                type="monotone"
                dataKey="predicted_aqi"
                stroke="rgb(var(--chart-1))"
                fillOpacity={1}
                fill="url(#aqiGradient)"
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="confidence_score"
                stroke="rgb(var(--chart-2))"
                strokeWidth={1}
                strokeDasharray="5 5"
                dot={false}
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
            <div className="text-2xl font-bold text-primary">{averageConfidence}%</div>
            <div className="text-sm text-muted-foreground">Avg Confidence</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
