import requests
import os
from datetime import datetime
from typing import Dict, List, Optional
from models.air_quality_models import AirQualityMeasurement, calculate_aqi
from config.database import db_config

class WAQIService:
    """
    World Air Quality Index (WAQI) API Service
    Free API providing real-time air quality data from 130+ countries
    API Documentation: https://aqicn.org/api/
    """
    def __init__(self):
        self.api_token = os.getenv('WAQI_API_TOKEN', '')
        self.base_url = "https://api.waqi.info"
        self.enabled = os.getenv('WAQI_API_ENABLED', 'true').lower() == 'true'
        
        if not self.api_token and self.enabled:
            print("Warning: WAQI_API_TOKEN not set. WAQI service will be disabled.")
            self.enabled = False
    
    def is_available(self) -> bool:
        """Check if WAQI service is available"""
        return self.enabled and bool(self.api_token)
    
    def get_current_air_quality_by_city(self, city_name: str) -> Optional[AirQualityMeasurement]:
        """
        Fetch current air quality data for a city by name
        
        Args:
            city_name: Name of the city (e.g., "New York", "London", "Beijing")
        
        Returns:
            AirQualityMeasurement object or None if failed
        """
        if not self.is_available():
            return None
        
        try:
            url = f"{self.base_url}/feed/{city_name}/"
            params = {'token': self.api_token}
            
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data.get('status') != 'ok':
                print(f"WAQI API error: {data.get('data', 'Unknown error')}")
                return None
            
            return self._parse_waqi_data(data['data'], city_name)
            
        except requests.RequestException as e:
            print(f"Error fetching WAQI data for {city_name}: {e}")
            return None
        except Exception as e:
            print(f"Error parsing WAQI data: {e}")
            return None
    
    def get_current_air_quality_by_coords(self, lat: float, lon: float, location_name: str) -> Optional[AirQualityMeasurement]:
        """
        Fetch current air quality data by coordinates
        
        Args:
            lat: Latitude
            lon: Longitude
            location_name: Name of the location for storage
        
        Returns:
            AirQualityMeasurement object or None if failed
        """
        if not self.is_available():
            return None
        
        try:
            url = f"{self.base_url}/feed/geo:{lat};{lon}/"
            params = {'token': self.api_token}
            
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data.get('status') != 'ok':
                print(f"WAQI API error: {data.get('data', 'Unknown error')}")
                return None
            
            return self._parse_waqi_data(data['data'], location_name)
            
        except requests.RequestException as e:
            print(f"Error fetching WAQI data for coordinates ({lat}, {lon}): {e}")
            return None
        except Exception as e:
            print(f"Error parsing WAQI data: {e}")
            return None
    
    def search_stations(self, keyword: str) -> List[Dict]:
        """
        Search for monitoring stations by keyword
        
        Args:
            keyword: Search keyword (city name, country, etc.)
        
        Returns:
            List of station information dictionaries
        """
        if not self.is_available():
            return []
        
        try:
            url = f"{self.base_url}/search/"
            params = {'token': self.api_token, 'keyword': keyword}
            
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            
            if data.get('status') == 'ok':
                return data.get('data', [])
            return []
            
        except Exception as e:
            print(f"Error searching WAQI stations: {e}")
            return []
    
    def _parse_waqi_data(self, data: Dict, location_name: str) -> Optional[AirQualityMeasurement]:
        """
        Parse WAQI API response data into AirQualityMeasurement object
        
        Args:
            data: WAQI API response data
            location_name: Name of the location
        
        Returns:
            AirQualityMeasurement object
        """
        try:
            # Get AQI (WAQI provides AQI directly)
            aqi = data.get('aqi', 0)
            if isinstance(aqi, str):
                aqi = int(aqi) if aqi != '-' else 0
            
            # Extract pollutant data (iaqi = individual air quality index)
            iaqi = data.get('iaqi', {})
            
            # Convert WAQI individual AQI values to concentrations (approximate)
            # WAQI provides AQI values, we need to estimate concentrations
            pm25 = self._aqi_to_pm25(iaqi.get('pm25', {}).get('v', 0))
            pm10 = self._aqi_to_pm10(iaqi.get('pm10', {}).get('v', 0))
            no2 = iaqi.get('no2', {}).get('v', 0)  # μg/m³
            so2 = iaqi.get('so2', {}).get('v', 0)  # μg/m³
            co = iaqi.get('co', {}).get('v', 0) / 1000  # Convert to mg/m³
            o3 = iaqi.get('o3', {}).get('v', 0)  # μg/m³
            
            # Extract weather data if available
            weather = data.get('iaqi', {})
            temperature = weather.get('t', {}).get('v', 0)
            humidity = weather.get('h', {}).get('v', 0)
            pressure = weather.get('p', {}).get('v', 0)
            wind_speed = weather.get('w', {}).get('v', 0)
            
            # Parse timestamp
            time_data = data.get('time', {})
            timestamp_str = time_data.get('iso', datetime.now().isoformat())
            timestamp = datetime.fromisoformat(timestamp_str.replace('Z', '+00:00'))
            
            measurement = AirQualityMeasurement(
                location=location_name,
                timestamp=timestamp,
                pm25=pm25,
                pm10=pm10,
                no2=no2,
                so2=so2,
                co=co,
                o3=o3,
                aqi=aqi,
                temperature=temperature,
                humidity=humidity,
                wind_speed=wind_speed,
                wind_direction=0,  # Not provided by WAQI
                pressure=pressure
            )
            
            return measurement
            
        except Exception as e:
            print(f"Error parsing WAQI data: {e}")
            return None
    
    def _aqi_to_pm25(self, aqi: float) -> float:
        """Convert PM2.5 AQI to concentration (μg/m³) - approximate"""
        if aqi <= 50:
            return aqi * 12 / 50
        elif aqi <= 100:
            return 12 + (aqi - 50) * 23.4 / 50
        elif aqi <= 150:
            return 35.4 + (aqi - 100) * 19.6 / 50
        elif aqi <= 200:
            return 55 + (aqi - 150) * 95 / 50
        elif aqi <= 300:
            return 150 + (aqi - 200) * 100 / 100
        else:
            return 250 + (aqi - 300) * 100 / 100
    
    def _aqi_to_pm10(self, aqi: float) -> float:
        """Convert PM10 AQI to concentration (μg/m³) - approximate"""
        if aqi <= 50:
            return aqi * 54 / 50
        elif aqi <= 100:
            return 54 + (aqi - 50) * 100 / 50
        elif aqi <= 150:
            return 154 + (aqi - 100) * 100 / 50
        elif aqi <= 200:
            return 254 + (aqi - 150) * 96 / 50
        elif aqi <= 300:
            return 350 + (aqi - 200) * 74 / 100
        else:
            return 424 + (aqi - 300) * 176 / 100
    
    def store_measurement(self, measurement: AirQualityMeasurement):
        """Store air quality measurement in database"""
        try:
            db = db_config.connect()
            collection = db['air_quality_measurements']
            
            measurement_dict = {
                'location': measurement.location,
                'timestamp': measurement.timestamp,
                'pm25': measurement.pm25,
                'pm10': measurement.pm10,
                'no2': measurement.no2,
                'so2': measurement.so2,
                'co': measurement.co,
                'o3': measurement.o3,
                'aqi': measurement.aqi,
                'temperature': measurement.temperature,
                'humidity': measurement.humidity,
                'wind_speed': measurement.wind_speed,
                'wind_direction': measurement.wind_direction,
                'pressure': measurement.pressure,
                'data_source': 'WAQI'
            }
            
            collection.insert_one(measurement_dict)
            print(f"Stored WAQI measurement for {measurement.location} at {measurement.timestamp}")
            
        except Exception as e:
            print(f"Error storing WAQI measurement: {e}")

# Service instance
waqi_service = WAQIService()
