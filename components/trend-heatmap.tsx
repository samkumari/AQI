"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface TrendHeatmapProps {
  data: Array<{
    hour: string
    day: string
    aqi: number
  }>
}

export function TrendHeatmap({ data }: TrendHeatmapProps) {
  const getHeatmapColor = (aqi: number) => {
    if (aqi <= 50) return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
    if (aqi <= 100) return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
    if (aqi <= 150) return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
    if (aqi <= 200) return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
    return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
  }

  const hours = Array.from(new Set(data.map((d) => d.hour))).sort()
  const days = Array.from(new Set(data.map((d) => d.day))).sort()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly AQI Heatmap</CardTitle>
        <CardDescription>Air quality patterns by hour and day</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="grid grid-cols-25 gap-1 text-xs">
            <div></div>
            {hours.map((hour) => (
              <div key={hour} className="text-center text-muted-foreground">
                {hour}
              </div>
            ))}
          </div>

          {days.map((day) => (
            <div key={day} className="grid grid-cols-25 gap-1">
              <div className="text-xs text-muted-foreground pr-2 flex items-center">{day}</div>
              {hours.map((hour) => {
                const dataPoint = data.find((d) => d.day === day && d.hour === hour)
                const aqi = dataPoint?.aqi || 0
                return (
                  <div
                    key={`${day}-${hour}`}
                    className={`h-6 w-6 rounded text-xs flex items-center justify-center font-medium ${getHeatmapColor(aqi)}`}
                    title={`${day} ${hour}: AQI ${aqi}`}
                  >
                    {aqi > 0 ? aqi : ""}
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-4 mt-4 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-100 dark:bg-green-900 rounded"></div>
            <span>Good (0-50)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-yellow-100 dark:bg-yellow-900 rounded"></div>
            <span>Moderate (51-100)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-orange-100 dark:bg-orange-900 rounded"></div>
            <span>Unhealthy (101-150)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-red-100 dark:bg-red-900 rounded"></div>
            <span>Very Unhealthy (151+)</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
