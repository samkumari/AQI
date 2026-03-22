"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { PieChart, Pie, Cell, ResponsiveContainer, Legend } from "recharts"

interface PollutantPieChartProps {
  data: {
    pm25: number
    pm10: number
    no2: number
    o3: number
    so2: number
    co: number
  }
}

export function PollutantPieChart({ data }: PollutantPieChartProps) {
  const chartData = [
    { name: "PM2.5", value: data.pm25, color: "hsl(var(--chart-1))" },
    { name: "PM10", value: data.pm10, color: "hsl(var(--chart-2))" },
    { name: "NO₂", value: data.no2, color: "hsl(var(--chart-3))" },
    { name: "O₃", value: data.o3, color: "hsl(var(--chart-4))" },
    { name: "SO₂", value: data.so2 || 0, color: "hsl(var(--chart-5))" },
    { name: "CO", value: data.co || 0, color: "hsl(var(--muted-foreground))" },
  ]

  const config = {
    pm25: { label: "PM2.5", color: "hsl(var(--chart-1))" },
    pm10: { label: "PM10", color: "hsl(var(--chart-2))" },
    no2: { label: "NO₂", color: "hsl(var(--chart-3))" },
    o3: { label: "O₃", color: "hsl(var(--chart-4))" },
    so2: { label: "SO₂", color: "hsl(var(--chart-5))" },
    co: { label: "CO", color: "hsl(var(--muted-foreground))" },
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pollutant Composition</CardTitle>
        <CardDescription>Breakdown of air pollutants by concentration</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={config} className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={2}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <ChartTooltip
                content={<ChartTooltipContent />}
                formatter={(value: any, name: string) => [`${value} μg/m³`, name]}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
