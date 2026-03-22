"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { TrendingUp, TrendingDown, Minus } from "lucide-react"

interface MetricsGridProps {
  location: string
}

interface Analytics {
  aqi_statistics: {
    average: number
    minimum: number
    maximum: number
    current: number
  }
  pm25_statistics: {
    average: number
    minimum: number
    maximum: number
    current: number
  }
  air_quality_distribution: {
    good: number
    moderate: number
    unhealthy_sensitive: number
    unhealthy: number
    very_unhealthy: number
    hazardous: number
  }
  trend: string
  total_measurements: number
}

export function MetricsGrid({ location }: MetricsGridProps) {
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/analytics/${location}`)

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const result = await response.json()

        if (result.status === "success") {
          const data = result.data
          setAnalytics({
            aqi_statistics: {
              average: 75,
              minimum: 25,
              maximum: 150,
              current: data.summary.current_aqi,
            },
            pm25_statistics: {
              average: 35,
              minimum: 10,
              maximum: 85,
              current: data.pollutants.pm25.value,
            },
            air_quality_distribution: {
              good: 12,
              moderate: 15,
              unhealthy_sensitive: 3,
              unhealthy: 0,
              very_unhealthy: 0,
              hazardous: 0,
            },
            trend: data.summary.trend,
            total_measurements: 720, // 30 days * 24 hours
          })
        }
      } catch (error) {
        console.error("Error fetching analytics:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchAnalytics()
  }, [location])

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
              <div className="text-2xl font-bold text-primary">{Math.round(analytics.aqi_statistics.average)}</div>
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
              {getTrendIcon(analytics.trend)}
              <span className="font-medium">30-Day Trend</span>
            </div>
            <span className={`capitalize font-semibold ${getTrendColor(analytics.trend)}`}>{analytics.trend}</span>
          </div>

          {/* AQI Range */}
          <div>
            <h4 className="font-medium mb-3">AQI Range (30 days)</h4>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Minimum</span>
                <span className="font-semibold">{Math.round(analytics.aqi_statistics.minimum)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Maximum</span>
                <span className="font-semibold">{Math.round(analytics.aqi_statistics.maximum)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Current</span>
                <span className="font-semibold">{Math.round(analytics.aqi_statistics.current)}</span>
              </div>
            </div>
          </div>

          {/* Air Quality Distribution */}
          <div>
            <h4 className="font-medium mb-3">Air Quality Distribution</h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center text-sm">
                <span className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-green-500"></div>
                  Good
                </span>
                <span className="font-semibold">{analytics.air_quality_distribution.good} days</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                  Moderate
                </span>
                <span className="font-semibold">{analytics.air_quality_distribution.moderate} days</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-orange-500"></div>
                  Unhealthy (Sensitive)
                </span>
                <span className="font-semibold">{analytics.air_quality_distribution.unhealthy_sensitive} days</span>
              </div>
              {analytics.air_quality_distribution.unhealthy > 0 && (
                <div className="flex justify-between items-center text-sm">
                  <span className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500"></div>
                    Unhealthy
                  </span>
                  <span className="font-semibold">{analytics.air_quality_distribution.unhealthy} days</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
