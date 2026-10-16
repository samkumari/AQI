"use client"

import { useEffect } from 'react'
import { RefreshCw, Clock, Database, TrendingUp } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useRealtimeAQI } from '@/hooks/use-realtime-aqi'

interface RealtimeAQIDisplayProps {
    location: string
    autoRefresh?: boolean
    refreshInterval?: number
}

function getAQIColor(aqi: number): string {
    if (aqi <= 50) return 'bg-green-500'
    if (aqi <= 100) return 'bg-lime-600'
    if (aqi <= 200) return 'bg-yellow-500'
    if (aqi <= 300) return 'bg-orange-500'
    if (aqi <= 400) return 'bg-red-500'
    return 'bg-purple-700'
}

function getAQILevel(aqi: number): string {
    if (aqi <= 50) return 'Good'
    if (aqi <= 100) return 'Satisfactory'
    if (aqi <= 200) return 'Moderate'
    if (aqi <= 300) return 'Poor'
    if (aqi <= 400) return 'Very Poor'
    return 'Severe'
}

export function RealtimeAQIDisplay({ location, autoRefresh = true, refreshInterval = 300000 }: RealtimeAQIDisplayProps) {
    const { data, loading, error, lastUpdated, refresh } = useRealtimeAQI({
        location,
        autoRefresh,
        refreshInterval,
    })

    const formatTimestamp = (date: Date | null) => {
        if (!date) return 'Never'
        const now = new Date()
        const diff = now.getTime() - date.getTime()
        const minutes = Math.floor(diff / 60000)

        if (minutes < 1) return 'Just now'
        if (minutes === 1) return '1 minute ago'
        if (minutes < 60) return `${minutes} minutes ago`

        const hours = Math.floor(minutes / 60)
        if (hours === 1) return '1 hour ago'
        return `${hours} hours ago`
    }

    if (error) {
        return (
            <Card className="border-destructive">
                <CardHeader>
                    <CardTitle className="text-destructive">Error Loading Data</CardTitle>
                    <CardDescription>{error}</CardDescription>
                </CardHeader>
                <CardContent>
                    <Button onClick={refresh} variant="outline">
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Try Again
                    </Button>
                </CardContent>
            </Card>
        )
    }

    return (
        <Card className="relative overflow-hidden">
            {/* Animated background gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-purple-500/10 to-pink-500/10 animate-pulse" />

            <CardHeader className="relative">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <TrendingUp className="h-5 w-5" />
                            Real-Time Air Quality
                        </CardTitle>
                        <CardDescription>{location}</CardDescription>
                    </div>
                    <Button
                        onClick={refresh}
                        disabled={loading}
                        size="sm"
                        variant="outline"
                    >
                        <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                </div>
            </CardHeader>

            <CardContent className="relative space-y-6">
                {loading && !data ? (
                    <div className="flex items-center justify-center h-40">
                        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : data ? (
                    <>
                        {/* Main AQI Display */}
                        <div className="text-center space-y-2">
                            <div className={`inline-flex items-center justify-center w-32 h-32 rounded-full ${getAQIColor(data.aqi)} text-white text-4xl font-bold shadow-lg`}>
                                {data.aqi}
                            </div>
                            <div>
                                <p className="text-2xl font-semibold">{getAQILevel(data.aqi)}</p>
                                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mt-1">
                                    <Database className="h-3 w-3" />
                                    <span>{data.data_source}</span>
                                </div>
                            </div>
                        </div>

                        {/* Pollutants Grid */}
                        <div className="grid grid-cols-3 gap-3">
                            <div className="bg-muted rounded-lg p-3 text-center">
                                <p className="text-xs text-muted-foreground mb-1">PM2.5</p>
                                <p className="text-lg font-semibold">{data.pollutants.pm25?.toFixed(1) ?? "—"}</p>
                                <p className="text-xs text-muted-foreground">μg/m³</p>
                            </div>
                            <div className="bg-muted rounded-lg p-3 text-center">
                                <p className="text-xs text-muted-foreground mb-1">PM10</p>
                                <p className="text-lg font-semibold">{data.pollutants.pm10?.toFixed(1) ?? "—"}</p>
                                <p className="text-xs text-muted-foreground">μg/m³</p>
                            </div>
                            <div className="bg-muted rounded-lg p-3 text-center">
                                <p className="text-xs text-muted-foreground mb-1">NO₂</p>
                                <p className="text-lg font-semibold">{data.pollutants.no2?.toFixed(1) ?? "—"}</p>
                                <p className="text-xs text-muted-foreground">μg/m³</p>
                            </div>
                            <div className="bg-muted rounded-lg p-3 text-center">
                                <p className="text-xs text-muted-foreground mb-1">SO₂</p>
                                <p className="text-lg font-semibold">{data.pollutants.so2?.toFixed(1) ?? "—"}</p>
                                <p className="text-xs text-muted-foreground">μg/m³</p>
                            </div>
                            <div className="bg-muted rounded-lg p-3 text-center">
                                <p className="text-xs text-muted-foreground mb-1">CO</p>
                                <p className="text-lg font-semibold">{data.pollutants.co?.toFixed(2) ?? "—"}</p>
                                <p className="text-xs text-muted-foreground">mg/m³</p>
                            </div>
                            <div className="bg-muted rounded-lg p-3 text-center">
                                <p className="text-xs text-muted-foreground mb-1">O₃</p>
                                <p className="text-lg font-semibold">{data.pollutants.o3?.toFixed(1) ?? "—"}</p>
                                <p className="text-xs text-muted-foreground">μg/m³</p>
                            </div>
                        </div>

                        {/* Weather Info */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-muted/50 rounded-lg p-3">
                                <p className="text-xs text-muted-foreground mb-1">Temperature</p>
                                <p className="text-lg font-semibold">{data.weather?.temperature?.toFixed(1) ?? "—"}°C</p>
                            </div>
                            <div className="bg-muted/50 rounded-lg p-3">
                                <p className="text-xs text-muted-foreground mb-1">Humidity</p>
                                <p className="text-lg font-semibold">{data.weather?.humidity?.toFixed(0) ?? "—"}%</p>
                            </div>
                            <div className="bg-muted/50 rounded-lg p-3">
                                <p className="text-xs text-muted-foreground mb-1">Wind Speed</p>
                                <p className="text-lg font-semibold">{data.weather?.wind_speed?.toFixed(1) ?? "—"} m/s</p>
                            </div>
                            <div className="bg-muted/50 rounded-lg p-3">
                                <p className="text-xs text-muted-foreground mb-1">Pressure</p>
                                <p className="text-lg font-semibold">{data.weather?.pressure?.toFixed(0) ?? "—"} hPa</p>
                            </div>
                        </div>

                        {/* Last Updated */}
                        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                            <Clock className="h-4 w-4" />
                            <span>Updated {formatTimestamp(lastUpdated)}</span>
                            {autoRefresh && (
                                <Badge variant="outline" className="ml-2">
                                    Auto-refresh
                                </Badge>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="text-center text-muted-foreground py-8">
                        No data available
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
