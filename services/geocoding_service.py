"""
Geocoding Service
Handles location lookups, reverse geocoding, and coordinate validation using Google Maps API
"""

import os
import requests
from typing import Dict, List, Optional, Tuple
from dotenv import load_dotenv

load_dotenv()

class GeocodingService:
    def __init__(self):
        self.api_key = os.getenv('NEXT_PUBLIC_GOOGLE_MAPS_KEY')
        if not self.api_key:
            print("Warning: NEXT_PUBLIC_GOOGLE_MAPS_KEY not set. Geocoding service will be limited.")
        
        self.base_url = "https://maps.googleapis.com/maps/api/geocode/json"
    
    def reverse_geocode(self, lat: float, lon: float) -> Optional[Dict]:
        """Convert coordinates to location name"""
        try:
            params = {
                'latlng': f"{lat},{lon}",
                'key': self.api_key
            }
            
            response = requests.get(self.base_url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data['status'] == 'OK' and data['results']:
                result = data['results'][0]
                
                # Extract location components
                city = None
                state = None
                country = None
                
                for component in result['address_components']:
                    if 'locality' in component['types']:
                        city = component['long_name']
                    elif 'administrative_area_level_1' in component['types']:
                        state = component['long_name']
                    elif 'country' in component['types']:
                        country = component['long_name']
                
                return {
                    'success': True,
                    'formatted_address': result['formatted_address'],
                    'city': city,
                    'state': state,
                    'country': country,
                    'lat': lat,
                    'lon': lon
                }
            
            return None
        except Exception as e:
            print(f"Error in reverse geocoding: {e}")
            return None
    
    def forward_geocode(self, address: str) -> Optional[Dict]:
        """Convert address/location name to coordinates"""
        try:
            params = {
                'address': address,
                'key': self.api_key
            }
            
            response = requests.get(self.base_url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data['status'] == 'OK' and data['results']:
                result = data['results'][0]
                location = result['geometry']['location']
                
                return {
                    'success': True,
                    'formatted_address': result['formatted_address'],
                    'lat': location['lat'],
                    'lon': location['lng'],
                    'place_id': result['place_id']
                }
            
            return None
        except Exception as e:
            print(f"Error in forward geocoding: {e}")
            return None
    
    def validate_coordinates(self, lat: float, lon: float) -> bool:
        """Validate if coordinates are within valid range"""
        return -90 <= lat <= 90 and -180 <= lon <= 180
    
    def get_nearby_cities(self, lat: float, lon: float, radius_km: int = 100) -> List[Dict]:
        """Get nearby cities (simplified - returns predefined Indian cities within radius)"""
        # Predefined Indian cities
        cities = [
            {"name": "Delhi", "lat": 28.6139, "lon": 77.2090},
            {"name": "Mumbai", "lat": 19.0760, "lon": 72.8777},
            {"name": "Bangalore", "lat": 12.9716, "lon": 77.5946},
            {"name": "Chennai", "lat": 13.0827, "lon": 80.2707},
            {"name": "Kolkata", "lat": 22.5726, "lon": 88.3639},
            {"name": "Hyderabad", "lat": 17.3850, "lon": 78.4867},
            {"name": "Pune", "lat": 18.5204, "lon": 73.8567}
        ]
        
        nearby = []
        for city in cities:
            distance = self._calculate_distance(lat, lon, city['lat'], city['lon'])
            if distance <= radius_km:
                nearby.append({
                    **city,
                    'distance_km': round(distance, 2)
                })
        
        # Sort by distance
        nearby.sort(key=lambda x: x['distance_km'])
        return nearby
    
    def _calculate_distance(self, lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate distance between two coordinates using Haversine formula"""
        from math import radians, sin, cos, sqrt, atan2
        
        R = 6371  # Earth's radius in kilometers
        
        lat1_rad = radians(lat1)
        lat2_rad = radians(lat2)
        delta_lat = radians(lat2 - lat1)
        delta_lon = radians(lon2 - lon1)
        
        a = sin(delta_lat / 2) ** 2 + cos(lat1_rad) * cos(lat2_rad) * sin(delta_lon / 2) ** 2
        c = 2 * atan2(sqrt(a), sqrt(1 - a))
        
        distance = R * c
        return distance

# Service instance
geocoding_service = GeocodingService()
