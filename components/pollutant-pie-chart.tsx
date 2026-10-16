"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface PollutantPieChartProps {
  data: {
    pm25: number | null
    pm10: number | null
    no2: number | null
    o3: number | null
    so2: number | null
    co: number | null
  }
}

export function PollutantPieChart({ data }: PollutantPieChartProps) {
  const measurements = [
    { name: "PM2.5", value: data.pm25, unit: "μg/m³" },
    { name: "PM10", value: data.pm10, unit: "μg/m³" },
    { name: "NO₂", value: data.no2, unit: "μg/m³" },
    { name: "O₃", value: data.o3, unit: "μg/m³" },
    { name: "SO₂", value: data.so2, unit: "μg/m³" },
    { name: "CO", value: data.co, unit: "mg/m³" },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pollutant concentrations</CardTitle>
        <CardDescription>Rolling averages used for CPCB-style AQI calculation</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        {measurements.map(({ name, value, unit }) => (
          <div key={name} className="rounded-lg bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">{name}</p>
            <p className="mt-1 font-semibold">
              {value === null ? "—" : `${value.toFixed(name === "CO" ? 2 : 1)} ${unit}`}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
