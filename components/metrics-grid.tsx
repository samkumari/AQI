"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { TrendingUp, TrendingDown, Minus } from "lucide-react"

interface MetricsGridProps {
  location: string
  coordinates?: { lat: number; lon: number }
}

interface Analytics {
  summary?: {
    average_aqi?: number
    current_aqi?: number
    max_aqi?: number
    min_aqi?: number
    trend?: string
    change_pct?: number
  }
  // Legacy Flask fields (kept for backward compat)
  aqi_statistics?: {
    average: number
    minimum: number
    maximum: number
    current: number
  }
  pm25_statistics?: {
    average: number
    minimum: number
    maximum: number
    current: number
  }
  aqi_distribution?: {
    good?: number
    satisfactory?: number
    moderate?: number
    poor?: number
    very_poor?: number
    severe?: number
    unhealthy_sensitive?: number
    unhealthy?: number
    very_unhealthy?: number
    hazardous?: number
  }
  air_quality_distribution?: {
    good?: number
    satisfactory?: number
    moderate?: number
    poor?: number
    very_poor?: number
    severe?: number
    unhealthy_sensitive?: number
    unhealthy?: number
    very_unhealthy?: number
    hazardous?: number
  }
  trend?: string
  total_measurements: number
}

export function MetricsGrid({ location, coordinates }: MetricsGridProps) {
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true)
        const query = new URLSearchParams()
        if (coordinates) {
          query.set("lat", String(coordinates.lat))
          query.set("lon", String(coordinates.lon))
        }
        const queryString = query.toString()
        const suffix = queryString ? `?${queryString}` : ""
        const response = await fetch(`/api/analytics/${encodeURIComponent(location)}${suffix}`)

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const result = await response.json()

        if (result.status === "success") {
          const data = result.data
          setAnalytics(data as Analytics)
        }
      } catch (error) {
        console.error("Error fetching analytics:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchAnalytics()
  }, [location, coordinates?.lat, coordinates?.lon])

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>30-Day Analytics</CardTitle>
          <CardDescription>Air quality statistics and trends</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!analytics) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>30-Day Analytics</CardTitle>
          <CardDescription>No data available</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <p>Analytics data not available for {location}</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "improving":
        return <TrendingDown className="h-4 w-4 text-green-500" />
      case "worsening":
        return <TrendingUp className="h-4 w-4 text-red-500" />
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />
    }
  }

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case "improving":
        return "text-green-500"
      case "worsening":
        return "text-red-500"
      default:
        return "text-muted-foreground"
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>30-Day Analytics</CardTitle>
        <CardDescription>Air quality statistics and trends for {location}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-primary">
                {Math.round(analytics.summary?.average_aqi ?? analytics.aqi_statistics?.average ?? 0)}
              </div>
              <div className="text-sm text-muted-foreground">Average AQI</div>
            </div>

            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-2xl font-bold text-primary">{analytics.total_measurements}</div>
              <div className="text-sm text-muted-foreground">Data Points</div>
            </div>
          </div>

          {/* Trend */}
          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
            <div className="flex items-center gap-2">
              {getTrendIcon(analytics.summary?.trend || analytics.trend || 'stable')}
              <span className="font-medium">30-Day Trend</span>
            </div>
            <span className={`capitalize font-semibold ${getTrendColor(analytics.summary?.trend || analytics.trend || 'stable')}`}>
              {analytics.summary?.trend || analytics.trend || 'stable'}
            </span>
          </div>

          {/* AQI Range */}
          <div>
            <h4 className="font-medium mb-3">AQI Range (30 days)</h4>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Minimum</span>
                <span className="font-semibold">
                  {Math.round(analytics.summary?.min_aqi ?? analytics.aqi_statistics?.minimum ?? 0)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Maximum</span>
                <span className="font-semibold">
                  {Math.round(analytics.summary?.max_aqi ?? analytics.aqi_statistics?.maximum ?? 0)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Average</span>
                <span className="font-semibold">
                  {Math.round(analytics.summary?.average_aqi ?? analytics.aqi_statistics?.average ?? 0)}
                </span>
              </div>
            </div>
          </div>

          {/* Air Quality Distribution */}
          <div>
            <h4 className="font-medium mb-3">Air Quality Distribution</h4>
            <div className="space-y-2">
              {(() => {
                const dist = analytics.aqi_distribution || analytics.air_quality_distribution || {}
                const categories = [
                  { label: "Good", count: dist.good ?? 0, color: "bg-green-500" },
                  { label: "Satisfactory", count: dist.satisfactory ?? 0, color: "bg-lime-500" },
                  { label: "Moderate", count: dist.moderate ?? 0, color: "bg-yellow-500" },
                  { label: "Poor", count: dist.poor ?? 0, color: "bg-orange-500" },
                  { label: "Very Poor", count: dist.very_poor ?? 0, color: "bg-red-500" },
                  { label: "Severe", count: dist.severe ?? 0, color: "bg-purple-600" },
                ]
                const total = categories.reduce((sum, category) => sum + category.count, 0) || 1
                return (
                  <>
                    {categories.map((category) => (
                      <div key={category.label} className="flex justify-between items-center text-sm">
                        <span className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${category.color}`} />
                          {category.label}
                        </span>
                        <span className="font-semibold">{category.count} ({Math.round(category.count / total * 100)}%)</span>
                      </div>
                    ))}
                  </>
                )
              })()}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
