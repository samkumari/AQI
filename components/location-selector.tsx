"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MapPin } from "lucide-react"

interface LocationSelectorProps {
  selectedLocation: string
  onLocationChange: (location: string) => void
}

const locations = [
  { value: "Delhi", label: "Delhi, India" },
  { value: "Mumbai", label: "Mumbai, India" },
  { value: "Bangalore", label: "Bangalore, India" },
  { value: "Chennai", label: "Chennai, India" },
  { value: "Kolkata", label: "Kolkata, India" },
  { value: "Hyderabad", label: "Hyderabad, India" },
  { value: "Pune", label: "Pune, India" },
]

export function LocationSelector({ selectedLocation, onLocationChange }: LocationSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <MapPin className="h-4 w-4 text-muted-foreground" />
      <Select value={selectedLocation} onValueChange={onLocationChange}>
        <SelectTrigger className="w-48">
          <SelectValue placeholder="Select location" />
        </SelectTrigger>
        <SelectContent>
          {locations.map((location) => (
            <SelectItem key={location.value} value={location.value}>
              {location.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
