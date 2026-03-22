"use client"

import type React from "react"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MapPin, Search, Loader2 } from "lucide-react"

interface LocationData {
  name: string
  lat: number
  lon: number
  display_name: string
}

interface MapLocationSelectorProps {
  selectedLocation: string
  onLocationChange: (location: string, coordinates?: { lat: number; lon: number }) => void
  className?: string
}

export function MapLocationSelector({ selectedLocation, onLocationChange, className }: MapLocationSelectorProps) {
  const [isClient, setIsClient] = useState(false)
  const [isMapLoaded, setIsMapLoaded] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [isGeocoding, setIsGeocoding] = useState(false)
  const [searchResults, setSearchResults] = useState<LocationData[]>([])
  const [selectedCoordinates, setSelectedCoordinates] = useState<{ lat: number; lon: number }>({
    lat: 17.3850,
    lon: 78.4867,
  })
  const [selectedLocationName, setSelectedLocationName] = useState(selectedLocation || "Hyderabad, India")
  const [map, setMap] = useState<any>(null)
  const [L, setL] = useState<any>(null)

  useEffect(() => {
    setIsClient(true)

    // Load Leaflet from CDN
    const loadLeaflet = async () => {
      try {
        // Load CSS
        if (!document.querySelector('link[href*="leaflet"]')) {
          const link = document.createElement("link")
          link.rel = "stylesheet"
          link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
          document.head.appendChild(link)
        }

        // Load JavaScript
        if (!window.L) {
          const script = document.createElement("script")
          script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
          script.onload = () => {
            setL(window.L)
            setIsMapLoaded(true)
          }
          document.head.appendChild(script)
        } else {
          setL(window.L)
          setIsMapLoaded(true)
        }
      } catch (error) {
        console.error("Error loading Leaflet:", error)
      }
    }

    loadLeaflet()
  }, [])

  useEffect(() => {
    if (isMapLoaded && L && !map) {
      // Initialize map
      const mapInstance = L.map("leaflet-map").setView([selectedCoordinates.lat, selectedCoordinates.lon], 10)

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(mapInstance)

      const marker = L.marker([selectedCoordinates.lat, selectedCoordinates.lon]).addTo(mapInstance)
      marker.bindPopup(
        `<div class="text-center"><div class="font-medium">${selectedLocationName}</div><div class="text-xs text-muted-foreground">${selectedCoordinates.lat.toFixed(4)}, ${selectedCoordinates.lon.toFixed(4)}</div></div>`,
      )

      mapInstance.on("click", (e: any) => {
        const { lat, lng } = e.latlng
        handleMapClick(lat, lng)
      })

      setMap(mapInstance)
    }
  }, [isMapLoaded, L, selectedCoordinates, selectedLocationName])

  // Search for places using Nominatim API
  const searchPlaces = useCallback(async (query: string) => {
    if (!query.trim()) return

    setIsSearching(true)
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1`,
      )
      const data = await response.json()

      const locations: LocationData[] = data.map((item: any) => ({
        name: item.name || item.display_name.split(",")[0],
        lat: Number.parseFloat(item.lat),
        lon: Number.parseFloat(item.lon),
        display_name: item.display_name,
      }))

      setSearchResults(locations)
    } catch (error) {
      console.error("Error searching places:", error)
      setSearchResults([])
    } finally {
      setIsSearching(false)
    }
  }, [])

  // Reverse geocode coordinates to get place name
  const reverseGeocode = useCallback(
    async (lat: number, lon: number) => {
      setIsGeocoding(true)
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&addressdetails=1`,
        )
        const data = await response.json()

        if (data && data.display_name) {
          const locationName = data.name || data.display_name.split(",")[0]
          setSelectedLocationName(`${locationName}, ${data.address?.country || "Unknown"}`)
          onLocationChange(locationName, { lat, lon })
        }
      } catch (error) {
        console.error("Error reverse geocoding:", error)
      } finally {
        setIsGeocoding(false)
      }
    },
    [onLocationChange],
  )

  // Handle map click
  const handleMapClick = useCallback(
    (lat: number, lon: number) => {
      setSelectedCoordinates({ lat, lon })

      if (map && L) {
        // Update marker position
        map.eachLayer((layer: any) => {
          if (layer instanceof L.Marker) {
            map.removeLayer(layer)
          }
        })

        const marker = L.marker([lat, lon]).addTo(map)
        marker
          .bindPopup(
            `<div class="text-center"><div class="font-medium">Selected Location</div><div class="text-xs">${lat.toFixed(4)}, ${lon.toFixed(4)}</div></div>`,
          )
          .openPopup()
      }

      reverseGeocode(lat, lon)
    },
    [map, L, reverseGeocode],
  )

  // Handle search result selection
  const handleLocationSelect = useCallback(
    (location: LocationData) => {
      setSelectedCoordinates({ lat: location.lat, lon: location.lon })
      setSelectedLocationName(location.display_name)
      setSearchResults([])
      setSearchQuery("")
      onLocationChange(location.name, { lat: location.lat, lon: location.lon })

      if (map && L) {
        map.setView([location.lat, location.lon], 10)

        // Update marker
        map.eachLayer((layer: any) => {
          if (layer instanceof L.Marker) {
            map.removeLayer(layer)
          }
        })

        const marker = L.marker([location.lat, location.lon]).addTo(map)
        marker
          .bindPopup(
            `<div class="text-center"><div class="font-medium">${location.name}</div><div class="text-xs">${location.display_name}</div></div>`,
          )
          .openPopup()
      }
    },
    [map, L, onLocationChange],
  )

  // Handle search input
  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      searchPlaces(searchQuery)
    },
    [searchQuery, searchPlaces],
  )

  if (!isClient) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Select Location
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 bg-muted rounded-lg">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Select Location
        </CardTitle>
        <div className="text-sm text-muted-foreground">
          Current: {selectedLocationName}
          {isGeocoding && <span className="ml-2 text-blue-400">Loading...</span>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search Form */}
        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            placeholder="Search for a city or place..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={isSearching} size="sm">
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          </Button>
        </form>

        {/* Search Results */}
        {searchResults.length > 0 && (
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {searchResults.map((location, index) => (
              <Button
                key={index}
                variant="ghost"
                className="w-full justify-start text-left h-auto p-2"
                onClick={() => handleLocationSelect(location)}
              >
                <div>
                  <div className="font-medium">{location.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{location.display_name}</div>
                </div>
              </Button>
            ))}
          </div>
        )}

        {/* Map Container */}
        <div className="h-64 rounded-lg overflow-hidden border">
          {!isMapLoaded ? (
            <div className="flex items-center justify-center h-full bg-muted">
              <div className="text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Loading map...</p>
              </div>
            </div>
          ) : (
            <div id="leaflet-map" className="h-full w-full" />
          )}
        </div>

        <div className="text-xs text-muted-foreground text-center">Click anywhere on the map to select a location</div>
      </CardContent>
    </Card>
  )
}
