"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AirQualityChart } from "@/components/air-quality-chart"
import { ForecastChart } from "@/components/forecast-chart"
import { HealthRiskPanel } from "@/components/health-risk-panel"
import { MapLocationSelector } from "@/components/map-location-selector"
import { MetricsGrid } from "@/components/metrics-grid"
import { RealtimeDashboard } from "@/components/realtime-dashboard"
import { PollutantPieChart } from "@/components/pollutant-pie-chart"
import { AQIComparisonBar } from "@/components/aqi-comparison-bar"
import { HealthRiskGauge } from "@/components/health-risk-gauge"
import { TrendHeatmap } from "@/components/trend-heatmap"
import {
  AlertTriangle,
  Wind,
  Thermometer,
  Droplets,
  Eye,
  Radio,
  RefreshCw,
  Wifi,
  WifiOff,
  Bell,
  User,
  LogOut,
  Map,
} from "lucide-react"
import { useAirQuality } from "@/hooks/use-air-quality"
import { useRealtimeAlerts } from "@/hooks/use-realtime-alerts"

export default function AirQualityDashboard() {
  const [selectedLocation, setSelectedLocation] = useState("Hyderabad")
  const [selectedCoordinates, setSelectedCoordinates] = useState<{ lat: number; lon: number }>({
    lat: 17.3850,
    lon: 78.4867,
  })
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState<{ name: string; email: string } | null>(null)
  const [showMapSelector, setShowMapSelector] = useState(false)

  const {
    data: currentData,
    loading,
    error,
    lastUpdated,
    isConnected,
    refresh,
    forceRefresh,
  } = useAirQuality({
    location: selectedLocation,
    coordinates: selectedCoordinates,
    autoRefresh: true,
    enableWebSocket: false, // Disabled WebSocket to prevent connection errors
  })

  const { alerts, unreadCount, markAllAsRead } = useRealtimeAlerts(selectedLocation)

  const handleLogin = () => {
    window.location.href = "/login"
  }

  const handleLogout = () => {
    setIsAuthenticated(false)
    setUser(null)
    // In a real app, this would clear tokens/session
  }

  const handleLocationChange = (location: string, coordinates?: { lat: number; lon: number }) => {
    setSelectedLocation(location)
    if (coordinates) {
      setSelectedCoordinates(coordinates)
    }
  }

  const getAQIStatus = (aqi: number) => {
    if (aqi <= 50) return { level: "Good", color: "aqi-good", bg: "bg-aqi-good" }
    if (aqi <= 100) return { level: "Moderate", color: "aqi-moderate", bg: "bg-aqi-moderate" }
    if (aqi <= 150)
      return {
        level: "Unhealthy for Sensitive Groups",
        color: "aqi-unhealthy-sensitive",
        bg: "bg-aqi-unhealthy-sensitive",
      }
    if (aqi <= 200) return { level: "Unhealthy", color: "aqi-unhealthy", bg: "bg-aqi-unhealthy" }
    if (aqi <= 300) return { level: "Very Unhealthy", color: "aqi-very-unhealthy", bg: "bg-aqi-very-unhealthy" }
    return { level: "Hazardous", color: "aqi-hazardous", bg: "bg-aqi-hazardous" }
  }

  if (loading && !currentData) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Wind className="h-6 w-6 text-primary animate-pulse" />
                  <h1 className="text-xl font-semibold text-balance">Air Quality Monitor</h1>
                </div>
                <Badge variant="secondary" className="text-xs">
                  Smart Cities
                </Badge>
              </div>
            </div>
          </div>
        </header>
        <main className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading air quality data...</p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  if (error && !currentData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Connection Error
            </CardTitle>
            <CardDescription>Unable to load air quality data</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button onClick={forceRefresh} className="w-full">
              <RefreshCw className="h-4 w-4 mr-2" />
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const aqiStatus = currentData ? getAQIStatus(currentData.air_quality.aqi) : null

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Wind className="h-6 w-6 text-primary" />
                <h1 className="text-xl font-semibold text-balance">Air Quality Monitor</h1>
              </div>
              <Badge variant="secondary" className="text-xs">
                Smart Cities
              </Badge>
              <div className="flex items-center gap-2">
                {isConnected ? (
                  <Badge variant="outline" className="text-xs text-green-600 border-green-600">
                    <Wifi className="h-3 w-3 mr-1" />
                    Live
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-xs text-orange-600 border-orange-600">
                    <WifiOff className="h-3 w-3 mr-1" />
                    Offline
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              {unreadCount > 0 && (
                <Button variant="outline" size="sm" onClick={markAllAsRead} className="relative bg-transparent">
                  <Bell className="h-4 w-4" />
                  <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 text-xs">{unreadCount}</Badge>
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowMapSelector(!showMapSelector)}
                className="bg-transparent"
              >
                <Map className="h-4 w-4 mr-2" />
                {showMapSelector ? "Hide Map" : "Show Map"}
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={refresh}
                disabled={loading}
                className="min-w-[80px] bg-transparent"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                {loading ? "Updating..." : "Refresh"}
              </Button>

              {isAuthenticated && user ? (
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-transparent">
                    <User className="h-3 w-3 mr-1" />
                    {user.name}
                  </Badge>
                  <Button variant="outline" size="sm" onClick={handleLogout} className="bg-transparent">
                    <LogOut className="h-4 w-4 mr-2" />
                    Logout
                  </Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={handleLogin} className="bg-transparent">
                  <User className="h-4 w-4 mr-2" />
                  Login
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {showMapSelector && (
          <div className="mb-6">
            <MapLocationSelector
              selectedLocation={selectedLocation}
              onLocationChange={handleLocationChange}
              className="w-full"
            />
          </div>
        )}

        {currentData && (
          <>
            {error && (
              <Card className="mb-6 border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-950">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2 text-orange-800 dark:text-orange-200">
                    <AlertTriangle className="h-4 w-4" />
                    <span className="text-sm">Some data may be outdated: {error}</span>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Current Status Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              {/* Main AQI Card */}
              <Card className={`lg:col-span-1 ${aqiStatus?.bg} border-0`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Air Quality Index</CardTitle>
                    {currentData.health_assessment.sensitive_groups_warning && (
                      <AlertTriangle className="h-4 w-4 text-destructive animate-pulse" />
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className={`text-4xl font-bold ${aqiStatus?.color}`}>{currentData.air_quality.aqi}</div>
                    <div>
                      <Badge className={`${aqiStatus?.color} bg-transparent border-current`}>{aqiStatus?.level}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {currentData.health_assessment.outdoor_activity_recommendation}
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Weather Conditions */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Weather Conditions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center gap-2">
                      <Thermometer className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="text-lg font-semibold">{currentData.weather.temperature}°C</div>
                        <div className="text-xs text-muted-foreground">Temperature</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Droplets className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="text-lg font-semibold">{currentData.weather.humidity}%</div>
                        <div className="text-xs text-muted-foreground">Humidity</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Wind className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="text-lg font-semibold">{currentData.weather.wind_speed} m/s</div>
                        <div className="text-xs text-muted-foreground">Wind Speed</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Eye className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="text-lg font-semibold">{currentData.weather.pressure} hPa</div>
                        <div className="text-xs text-muted-foreground">Pressure</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Quick Stats */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Pollutant Levels</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">PM2.5</span>
                      <span className="font-semibold">{currentData.air_quality.pm25} μg/m³</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">PM10</span>
                      <span className="font-semibold">{currentData.air_quality.pm10} μg/m³</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">NO₂</span>
                      <span className="font-semibold">{currentData.air_quality.no2} μg/m³</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">O₃</span>
                      <span className="font-semibold">{currentData.air_quality.o3} μg/m³</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Main Dashboard Tabs */}
            <Tabs defaultValue="overview" className="space-y-6">
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="realtime" className="flex items-center gap-2">
                  <Radio className="h-4 w-4" />
                  Real-time
                  {isConnected && <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />}
                </TabsTrigger>
                <TabsTrigger value="forecast">Forecast</TabsTrigger>
                <TabsTrigger value="health">Health Risk</TabsTrigger>
                <TabsTrigger value="analytics">Analytics</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <AirQualityChart location={selectedLocation} />
                  <MetricsGrid location={selectedLocation} />
                </div>
              </TabsContent>

              <TabsContent value="realtime" className="space-y-6">
                <RealtimeDashboard selectedLocation={selectedLocation} coordinates={selectedCoordinates} />
              </TabsContent>

              <TabsContent value="forecast" className="space-y-6">
                <ForecastChart location={selectedLocation} />
              </TabsContent>

              <TabsContent value="health" className="space-y-6">
                <HealthRiskPanel
                  healthAssessment={currentData.health_assessment}
                  currentAQI={currentData.air_quality.aqi}
                  location={selectedLocation}
                />
              </TabsContent>

              <TabsContent value="analytics" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {currentData && (
                    <PollutantPieChart
                      data={{
                        pm25: currentData.air_quality.pm25,
                        pm10: currentData.air_quality.pm10,
                        no2: currentData.air_quality.no2,
                        o3: currentData.air_quality.o3,
                        so2: 12, // Mock data
                        co: 8, // Mock data
                      }}
                    />
                  )}

                  <AQIComparisonBar
                    locations={[
                      { name: "New York", aqi: currentData?.air_quality.aqi || 85, status: "Moderate" },
                      { name: "Los Angeles", aqi: 120, status: "Unhealthy" },
                      { name: "Chicago", aqi: 65, status: "Moderate" },
                      { name: "Houston", aqi: 95, status: "Moderate" },
                      { name: "Phoenix", aqi: 110, status: "Unhealthy" },
                    ]}
                  />

                  {currentData && (
                    <HealthRiskGauge
                      aqi={currentData.air_quality.aqi}
                      riskLevel={aqiStatus?.level || "Unknown"}
                      sensitiveGroupsWarning={currentData.health_assessment.sensitive_groups_warning}
                    />
                  )}

                  <TrendHeatmap
                    data={[
                      // Mock weekly heatmap data
                      { hour: "00", day: "Mon", aqi: 45 },
                      { hour: "06", day: "Mon", aqi: 65 },
                      { hour: "12", day: "Mon", aqi: 85 },
                      { hour: "18", day: "Mon", aqi: 75 },
                      { hour: "00", day: "Tue", aqi: 50 },
                      { hour: "06", day: "Tue", aqi: 70 },
                      { hour: "12", day: "Tue", aqi: 90 },
                      { hour: "18", day: "Tue", aqi: 80 },
                      // Add more mock data for complete heatmap
                    ]}
                  />
                </div>
              </TabsContent>
            </Tabs>

            {/* Footer */}
            <footer className="mt-12 pt-6 border-t border-border">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  Last updated: {lastUpdated?.toLocaleString() || "Never"}
                  {!isConnected && (
                    <Badge variant="outline" className="text-xs">
                      Auto-refresh: 5min
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <span>Data source: OpenWeather API</span>
                  <span>•</span>
                  <span>ML Models: ARIMA + LSTM Ensemble</span>
                  <span>•</span>
                  <span>Real-time Processing: API Polling</span>{" "}
                  {/* Updated to reflect API polling instead of WebSocket */}
                </div>
              </div>
            </footer>
          </>
        )}
      </main>
    </div>
  )
}
