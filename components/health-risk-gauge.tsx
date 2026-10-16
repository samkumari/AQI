"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface HealthRiskGaugeProps {
  aqi: number
  riskLevel: string
  sensitiveGroupsWarning: boolean
}

export function HealthRiskGauge({ aqi, riskLevel, sensitiveGroupsWarning }: HealthRiskGaugeProps) {
  const getGaugeColor = (aqi: number) => {
    if (aqi <= 50) return "text-green-500"
    if (aqi <= 100) return "text-lime-600"
    if (aqi <= 200) return "text-yellow-500"
    if (aqi <= 300) return "text-orange-500"
    if (aqi <= 400) return "text-red-500"
    return "text-purple-600"
  }

  const getGaugePercentage = (aqi: number) => {
    return Math.min((aqi / 500) * 100, 100)
  }

  const percentage = getGaugePercentage(aqi)
  const circumference = 2 * Math.PI * 45
  const strokeDasharray = `${(percentage / 100) * circumference} ${circumference}`

  return (
    <Card>
      <CardHeader>
        <CardTitle>Health Risk Level</CardTitle>
        <CardDescription>CPCB India AQI scale (0-500 estimate)</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center space-y-4">
        <div className="relative w-32 h-32">
          <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 100 100">
            {/* Background circle */}
            <circle cx="50" cy="50" r="45" stroke="hsl(var(--muted))" strokeWidth="8" fill="none" />
            {/* Progress circle */}
            <circle
              cx="50"
              cy="50"
              r="45"
              stroke="currentColor"
              strokeWidth="8"
              fill="none"
              strokeDasharray={strokeDasharray}
              strokeLinecap="round"
              className={`transition-all duration-1000 ${getGaugeColor(aqi)}`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-bold ${getGaugeColor(aqi)}`}>{aqi}</span>
            <span className="text-xs text-muted-foreground">AQI</span>
          </div>
        </div>

        <div className="text-center space-y-2">
          <Badge variant={aqi > 100 ? "destructive" : "secondary"} className="text-sm">
            {riskLevel}
          </Badge>
          {sensitiveGroupsWarning && (
            <Badge variant="outline" className="text-xs text-orange-600 border-orange-600">
              ⚠️ Sensitive Groups Warning
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
