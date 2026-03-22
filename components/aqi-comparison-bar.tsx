"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts"

interface AQIComparisonBarProps {
  locations: Array<{
    name: string
    aqi: number
    status: string
  }>
}

export function AQIComparisonBar({ locations }: AQIComparisonBarProps) {
  const getBarColor = (aqi: number) => {
    if (aqi <= 50) return "hsl(var(--chart-1))"
    if (aqi <= 100) return "hsl(var(--chart-2))"
    if (aqi <= 150) return "hsl(var(--chart-3))"
    if (aqi <= 200) return "hsl(var(--chart-4))"
    return "hsl(var(--chart-5))"
  }

  const config = {
    aqi: { label: "AQI", color: "hsl(var(--chart-1))" },
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>City AQI Comparison</CardTitle>
        <CardDescription>Air quality index across different cities</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={config} className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={locations} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="name"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <ChartTooltip
                content={<ChartTooltipContent />}
                formatter={(value: any, name: string, props: any) => [
                  `${value} AQI (${props.payload.status})`,
                  "Air Quality",
                ]}
              />
              <Bar dataKey="aqi" fill={(entry: any) => getBarColor(entry.aqi)} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
