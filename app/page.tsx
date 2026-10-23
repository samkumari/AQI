"use client"

import { useState, useEffect, useRef } from "react"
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
import { HealthRiskGauge } from "@/components/health-risk-gauge"
import { FloatingChatbot } from "@/components/floating-chatbot"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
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
  LocateFixed,
  Volume2,
  VolumeX,
} from "lucide-react"
import { useAirQuality } from "@/hooks/use-air-quality"
import { useRealtimeAlerts } from "@/hooks/use-realtime-alerts"
import { useAQIAlert } from "@/hooks/use-aqi-alert"

export default function AirQualityDashboard() {
  const [selectedLocation, setSelectedLocation] = useState("Hyderabad")
  const [selectedCoordinates, setSelectedCoordinates] = useState<{ lat: number; lon: number } | undefined>({
    lat: 17.3850,
    lon: 78.4867,
  })
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [user, setUser] = useState<{ name: string; email: string } | null>(null)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [showMapSelector, setShowMapSelector] = useState(false)
  const [geoStatus, setGeoStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [geoMessage, setGeoMessage] = useState<string | null>(null)
  const [alertSoundEnabled, setAlertSoundEnabled] = useState(false)
  const geoMessageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const locationWatchIdRef = useRef<number | null>(null)
  const firstLiveLocationRef = useRef(true)
  const lastAppliedLiveLocationRef = useRef<{ lat: number; lon: number; updatedAt: number } | null>(null)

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
    enabled: isAuthenticated,
    autoRefresh: true,
    enableWebSocket: false, // Disabled WebSocket to prevent connection errors
  })

  const { alerts, unreadCount, markAllAsRead, error: notificationError } = useRealtimeAlerts(
    selectedLocation,
    selectedCoordinates,
    isAuthenticated,
  )

  useEffect(() => {
    let cancelled = false
    fetch("/api/auth/me")
      .then(async (response) => {
        const result = await response.json()
        if (cancelled) return
        if (response.status === 401) {
          window.location.replace("/login")
          return
        }
        if (!response.ok) {
          setAuthError(result.message || "Unable to verify your sign-in.")
          return
        }
        setUser(result.user)
        setIsAuthenticated(true)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setAuthError(error instanceof Error ? error.message : "Unable to verify your sign-in.")
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecked(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // ----- AQI Alert Sound -----
  const currentAQI = currentData?.air_quality?.aqi ?? null
  const { getAudioContext, audioError } = useAQIAlert(currentAQI, {
    threshold: 10,
    enabled: alertSoundEnabled,
    locationKey: selectedLocation,
  })

  const requestUserLocation = () => {
    if (locationWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(locationWatchIdRef.current)
      locationWatchIdRef.current = null
      firstLiveLocationRef.current = true
      lastAppliedLiveLocationRef.current = null
      setGeoStatus("idle")
      setGeoMessage("Live location tracking stopped. Your last location remains selected.")
      if (geoMessageTimerRef.current) clearTimeout(geoMessageTimerRef.current)
      geoMessageTimerRef.current = setTimeout(() => setGeoMessage(null), 5000)
      return
    }

    if (!navigator.geolocation) {
      setGeoStatus("error")
      setGeoMessage("Geolocation not supported by your browser")
      return
    }
    setGeoStatus("loading")
    setGeoMessage("Waiting for permission to use your live location...")
    firstLiveLocationRef.current = true
    lastAppliedLiveLocationRef.current = null

    try {
      locationWatchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude } = position.coords
          const now = Date.now()
          const previous = lastAppliedLiveLocationRef.current
          const distanceMeters = previous
            ? Math.hypot(
                (latitude - previous.lat) * 111_000,
                (longitude - previous.lon) * 111_000 * Math.cos((latitude * Math.PI) / 180),
              )
            : Number.POSITIVE_INFINITY

          if (!previous || distanceMeters >= 500 || now - previous.updatedAt >= 60_000) {
            setSelectedCoordinates({ lat: latitude, lon: longitude })
            lastAppliedLiveLocationRef.current = { lat: latitude, lon: longitude, updatedAt: now }
          }
          setSelectedLocation("My Location")
          setGeoStatus("success")

          if (firstLiveLocationRef.current) {
            firstLiveLocationRef.current = false
            setGeoMessage("Live location is active. AQI will update as your location changes.")
            if (geoMessageTimerRef.current) clearTimeout(geoMessageTimerRef.current)
            geoMessageTimerRef.current = setTimeout(() => setGeoMessage(null), 5000)
          }
        },
        (err) => {
          if (locationWatchIdRef.current !== null) {
            navigator.geolocation.clearWatch(locationWatchIdRef.current)
            locationWatchIdRef.current = null
          }
          setGeoStatus("error")
          const msgs: Record<number, string> = {
            1: "Location permission denied",
            2: "Location unavailable",
            3: "Location request timed out",
          }
          setGeoMessage(msgs[err.code] ?? "Failed to get location")
          if (geoMessageTimerRef.current) clearTimeout(geoMessageTimerRef.current)
          geoMessageTimerRef.current = setTimeout(() => setGeoMessage(null), 5000)
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
      )
    } catch (error) {
      setGeoStatus("error")
      setGeoMessage(error instanceof Error ? error.message : "Unable to start live location tracking")
    }
  }

  // Location is requested only after the user chooses to share it.
  useEffect(() => {
    return () => {
      if (locationWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(locationWatchIdRef.current)
        locationWatchIdRef.current = null
      }
      if (geoMessageTimerRef.current) clearTimeout(geoMessageTimerRef.current)
    }
  }, [])

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" })
    setIsAuthenticated(false)
    setUser(null)
    window.location.href = "/login"
  }

  const handleLocationChange = (location: string, coordinates?: { lat: number; lon: number }) => {
    if (locationWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(locationWatchIdRef.current)
      locationWatchIdRef.current = null
      firstLiveLocationRef.current = true
      lastAppliedLiveLocationRef.current = null
      setGeoStatus("idle")
      setGeoMessage(null)
      if (geoMessageTimerRef.current) clearTimeout(geoMessageTimerRef.current)
    }
    setSelectedLocation(location)
    setSelectedCoordinates(coordinates)
  }

  const getAQIStatus = (aqi: number) => {
    if (aqi <= 50) return { level: "Good", color: "text-green-600", bg: "bg-green-50 dark:bg-green-950" }
    if (aqi <= 100) return { level: "Satisfactory", color: "text-lime-600", bg: "bg-lime-50 dark:bg-lime-950" }
    if (aqi <= 200) return { level: "Moderate", color: "text-yellow-600", bg: "bg-yellow-50 dark:bg-yellow-950" }
    if (aqi <= 300) return { level: "Poor", color: "text-orange-600", bg: "bg-orange-50 dark:bg-orange-950" }
    if (aqi <= 400) return { level: "Very Poor", color: "text-red-600", bg: "bg-red-50 dark:bg-red-950" }
    return { level: "Severe", color: "text-purple-700", bg: "bg-purple-50 dark:bg-purple-950" }
  }

  const formatMeasurement = (value: number | null | undefined, digits = 1) =>
    value === null || value === undefined ? "—" : value.toFixed(digits)

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-b-2 border-primary" />
          <p className="text-muted-foreground">Checking your sign-in...</p>
        </div>
      </div>
    )
  }

  if (authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="w-full max-w-lg">
          <CardHeader>
            <CardTitle className="text-destructive">Sign-in service unavailable</CardTitle>
            <CardDescription>{authError}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => window.location.assign("/login")}>Go to sign in</Button>
          </CardContent>
        </Card>
      </div>
    )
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
        <FloatingChatbot location={selectedLocation} />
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
        <FloatingChatbot location={selectedLocation} />
      </div>
    )
  }

  const aqiStatus = currentData ? getAQIStatus(currentData.air_quality.aqi) : null

  return (
    <div className="min-h-screen bg-background">
      {/* Geo / Alert status banner */}
      {geoMessage && (
        <div
          className={`fixed top-0 left-0 right-0 z-[60] text-center text-sm py-2 px-4 transition-all ${
            geoStatus === "error"
              ? "bg-destructive text-destructive-foreground"
              : geoStatus === "success"
              ? "bg-green-600 text-white"
              : "bg-primary text-primary-foreground"
          }`}
        >
          {geoStatus === "loading" && (
            <span className="inline-block animate-spin mr-2">⟳</span>
          )}
          {geoMessage}
        </div>
      )}

      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2">
                <Wind className="h-6 w-6 text-primary" />
                <h1 className="text-lg font-semibold text-balance sm:text-xl">Air Quality Monitor</h1>
              </div>
              <Badge variant="secondary" className="hidden text-xs sm:inline-flex">
                Smart Cities
              </Badge>
              <div className="flex items-center gap-2">
                {isConnected ? (
                  <Badge variant="outline" className="text-xs text-green-600 border-green-600">
                    <Wifi className="h-3 w-3 mr-1" />
                  Model feed online
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-xs text-orange-600 border-orange-600">
                    <WifiOff className="h-3 w-3 mr-1" />
                    Offline
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <Dialog
                open={notificationsOpen}
                onOpenChange={(open) => {
                  setNotificationsOpen(open)
                  if (open) markAllAsRead()
                }}
              >
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="relative bg-transparent"
                    aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && <Badge className="absolute -right-2 -top-2 h-5 w-5 p-0 text-xs">{unreadCount}</Badge>}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Notifications</DialogTitle>
                    <DialogDescription>Air-quality and health alerts for {selectedLocation}.</DialogDescription>
                  </DialogHeader>
                  {alerts.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      {notificationError || "No current alerts. We’ll show new alerts here when conditions change."}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {alerts.map((alert) => (
                        <div key={alert.id} className="rounded-lg border p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium">{alert.title}</p>
                              <p className="mt-1 text-sm text-muted-foreground">{alert.message}</p>
                              <p className="mt-2 text-xs text-muted-foreground">
                                {alert.location} · {new Date(alert.timestamp).toLocaleString()}
                              </p>
                            </div>
                            <Badge variant={alert.severity === "high" ? "destructive" : "secondary"}>
                              {alert.severity}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </DialogContent>
              </Dialog>

              {/* Alert sound toggle */}
              <Button
                variant="outline"
                size="sm"
                title={alertSoundEnabled ? "Mute AQI alerts" : "Enable sounds for AQI increases of 10 points or more"}
                aria-label={alertSoundEnabled ? "Mute AQI alerts" : "Enable sounds for AQI increases of 10 points or more"}
                onClick={() => {
                  if (alertSoundEnabled) {
                    setAlertSoundEnabled(false)
                  } else {
                    if (getAudioContext()) setAlertSoundEnabled(true)
                  }
                }}
                className="bg-transparent"
              >
                {alertSoundEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </Button>

              {/* Use my location */}
              <Button
                variant="outline"
                size="sm"
                onClick={requestUserLocation}
                disabled={geoStatus === "loading"}
                title={locationWatchIdRef.current === null ? "Start live location tracking while this page is open" : "Stop live location tracking"}
                aria-label={locationWatchIdRef.current === null ? "Start live location tracking" : "Stop live location tracking"}
                className="bg-transparent"
              >
                <LocateFixed
                  className={`h-4 w-4 mr-2 ${
                    geoStatus === "loading" ? "animate-pulse text-primary" :
                    geoStatus === "success" ? "text-green-500" : ""
                  }`}
                />
                <span className="hidden sm:inline">
                  {geoStatus === "loading" ? "Locating..." : locationWatchIdRef.current !== null ? "Live location on" : "My Location"}
                </span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowMapSelector(!showMapSelector)}
                title={showMapSelector ? "Hide map" : "Show map"}
                aria-label={showMapSelector ? "Hide map" : "Show map"}
                className="bg-transparent"
              >
                <Map className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">{showMapSelector ? "Hide Map" : "Show Map"}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={refresh}
                disabled={loading}
                title="Refresh air-quality data"
                aria-label="Refresh air-quality data"
                className="min-w-[80px] bg-transparent"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">{loading ? "Updating..." : "Refresh"}</span>
              </Button>

              {isAuthenticated && user ? (
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-transparent">
                    <User className="h-3 w-3 mr-1" />
                    {user.name}
                  </Badge>
                  <Button variant="outline" size="sm" onClick={handleLogout} aria-label="Log out" className="bg-transparent">
                    <LogOut className="h-4 w-4 mr-2" />
                    <span className="hidden sm:inline">Logout</span>
                  </Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={() => window.location.assign("/login")} aria-label="Log in" className="bg-transparent">
                  <User className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Login</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {audioError && (
        <p role="alert" className="container mx-auto px-4 pt-3 text-sm text-destructive">
          {audioError}
        </p>
      )}

      <main className="container mx-auto px-3 py-5 sm:px-4 sm:py-6">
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
                    <div>
                      <CardTitle className="text-sm font-medium text-muted-foreground">India AQI estimate</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">
                        CPCB method • Open-Meteo model, not an official station reading
                      </p>
                    </div>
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
                        <div className="text-lg font-semibold">{formatMeasurement(currentData.weather?.temperature)}°C</div>
                        <div className="text-xs text-muted-foreground">Temperature</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Droplets className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="text-lg font-semibold">{formatMeasurement(currentData.weather?.humidity, 0)}%</div>
                        <div className="text-xs text-muted-foreground">Humidity</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Wind className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="text-lg font-semibold">{formatMeasurement(currentData.weather?.wind_speed)} m/s</div>
                        <div className="text-xs text-muted-foreground">Wind Speed</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Eye className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <div className="text-lg font-semibold">{formatMeasurement(currentData.weather?.pressure, 0)} hPa</div>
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
                      <span className="font-semibold">{formatMeasurement(currentData.air_quality.pm25)} μg/m³</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">PM10</span>
                      <span className="font-semibold">{formatMeasurement(currentData.air_quality.pm10)} μg/m³</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">NO₂</span>
                      <span className="font-semibold">{formatMeasurement(currentData.air_quality.no2)} μg/m³</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">O₃</span>
                      <span className="font-semibold">{formatMeasurement(currentData.air_quality.o3)} μg/m³</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Main Dashboard Tabs */}
            <Tabs defaultValue="overview" className="space-y-6">
              <TabsList className="grid h-auto w-full grid-cols-5 gap-0.5">
                <TabsTrigger value="overview" className="px-1 text-[11px] sm:px-2 sm:text-sm">Overview</TabsTrigger>
                <TabsTrigger value="realtime" className="gap-1 px-1 text-[11px] sm:gap-2 sm:px-2 sm:text-sm">
                  <Radio className="hidden h-4 w-4 sm:inline-block" />
                  <span className="sm:hidden">Live</span>
                  <span className="hidden sm:inline">Real-time</span>
                  {isConnected && <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />}
                </TabsTrigger>
                <TabsTrigger value="forecast" className="px-1 text-[11px] sm:px-2 sm:text-sm">Forecast</TabsTrigger>
                <TabsTrigger value="health" className="px-1 text-[11px] sm:px-2 sm:text-sm">Health</TabsTrigger>
                <TabsTrigger value="analytics" className="px-1 text-[11px] sm:px-2 sm:text-sm">Analytics</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <AirQualityChart location={selectedLocation} coordinates={selectedCoordinates} />
                  <MetricsGrid location={selectedLocation} coordinates={selectedCoordinates} />
                </div>
              </TabsContent>

              <TabsContent value="realtime" className="space-y-6">
                <RealtimeDashboard selectedLocation={selectedLocation} coordinates={selectedCoordinates} />
              </TabsContent>

              <TabsContent value="forecast" className="space-y-6">
                <ForecastChart location={selectedLocation} coordinates={selectedCoordinates} />
              </TabsContent>

              <TabsContent value="health" className="space-y-6">
                <HealthRiskPanel
                  healthAssessment={currentData.health_assessment}
                  currentAQI={currentData.air_quality.aqi}
                  location={selectedLocation}
                  coordinates={selectedCoordinates}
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
                        so2: currentData.air_quality.so2,
                        co: currentData.air_quality.co,
                      }}
                    />
                  )}

                  {currentData && (
                    <HealthRiskGauge
                      aqi={currentData.air_quality.aqi}
                      riskLevel={aqiStatus?.level || "Unknown"}
                      sensitiveGroupsWarning={currentData.health_assessment.sensitive_groups_warning}
                    />
                  )}

                  <MetricsGrid location={selectedLocation} coordinates={selectedCoordinates} />
                </div>
              </TabsContent>
            </Tabs>

            {/* Footer */}
            <footer className="mt-12 pt-6 border-t border-border">
              <div className="flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:text-sm">
                <div className="flex items-center gap-2">
                  Last updated: {lastUpdated?.toLocaleString() || "Never"}
                  {!isConnected && (
                    <Badge variant="outline" className="text-xs">
                      Auto-refresh: 5min
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:justify-end sm:gap-4">
                  <span>Data: Open-Meteo CAMS model estimate</span>
                  <span>•</span>
                  <span>AQI: CPCB India method, not an official station reading</span>
                  <span>•</span>
                  <span>Refresh: API polling</span>
                </div>
              </div>
            </footer>
          </>
        )}
      </main>
      <FloatingChatbot
        location={selectedLocation}
        aqi={currentData?.air_quality.aqi}
        pollutants={
          currentData
            ? {
                pm25: currentData.air_quality.pm25,
                pm10: currentData.air_quality.pm10,
                no2: currentData.air_quality.no2,
                so2: currentData.air_quality.so2,
                co: currentData.air_quality.co,
                o3: currentData.air_quality.o3,
              }
            : undefined
        }
      />
    </div>
  )
}
