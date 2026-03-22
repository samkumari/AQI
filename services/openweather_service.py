import requests
import os
from datetime import datetime, timedelta
from typing import Dict, List, Optional
from models.air_quality_models import AirQualityMeasurement, WeatherData, calculate_aqi
from config.database import db_config

class OpenWeatherService:
    def __init__(self):
        self.api_key = os.getenv('OPENWEATHER_API_KEY')
        self.base_url = "http://api.openweathermap.org/data/2.5"
        self.air_pollution_url = "http://api.openweathermap.org/data/2.5/air_pollution"
        
        if not self.api_key:
            raise ValueError("OPENWEATHER_API_KEY environment variable is required")
    
    def get_current_air_quality(self, lat: float, lon: float, location_name: str) -> Optional[AirQualityMeasurement]:
        """Fetch current air quality data for a location"""
        try:
            # Get air pollution data
            pollution_url = f"{self.air_pollution_url}"
            pollution_params = {
                'lat': lat,
                'lon': lon,
                'appid': self.api_key
            }
            
            pollution_response = requests.get(pollution_url, params=pollution_params)
            pollution_response.raise_for_status()
            pollution_data = pollution_response.json()
            
            # Get weather data
            weather_url = f"{self.base_url}/weather"
            weather_params = {
                'lat': lat,
                'lon': lon,
                'appid': self.api_key,
                'units': 'metric'
            }
            
            weather_response = requests.get(weather_url, params=weather_params)
            weather_response.raise_for_status()
            weather_data = weather_response.json()
            
            # Extract pollution components
            components = pollution_data['list'][0]['components']
            main_data = pollution_data['list'][0]['main']
            
            # Convert units and calculate AQI
            pm25 = components.get('pm2_5', 0)
            pm10 = components.get('pm10', 0)
            no2 = components.get('no2', 0)
            so2 = components.get('so2', 0)
            co = components.get('co', 0) / 1000  # Convert to mg/m³
            o3 = components.get('o3', 0)
            
            aqi = calculate_aqi(pm25, pm10, no2, so2, co, o3)
            
            # Create measurement object
            measurement = AirQualityMeasurement(
                location=location_name,
                timestamp=datetime.now(),
                pm25=pm25,
                pm10=pm10,
                no2=no2,
                so2=so2,
                co=co,
                o3=o3,
                aqi=aqi,
                temperature=weather_data['main']['temp'],
                humidity=weather_data['main']['humidity'],
                wind_speed=weather_data['wind'].get('speed', 0),
                wind_direction=weather_data['wind'].get('deg', 0),
                pressure=weather_data['main']['pressure']
            )
            
            return measurement
            
        except requests.RequestException as e:
            print(f"Error fetching air quality data: {e}")
            return None
        except KeyError as e:
            print(f"Error parsing air quality data: {e}")
            return None
    
    def get_air_quality_forecast(self, lat: float, lon: float, location_name: str) -> List[AirQualityMeasurement]:
        """Fetch 5-day air quality forecast"""
        try:
            forecast_url = f"{self.air_pollution_url}/forecast"
            params = {
                'lat': lat,
                'lon': lon,
                'appid': self.api_key
            }
            
            response = requests.get(forecast_url, params=params)
            response.raise_for_status()
            data = response.json()
            
            measurements = []
            for item in data['list']:
                components = item['components']
                timestamp = datetime.fromtimestamp(item['dt'])
                
                pm25 = components.get('pm2_5', 0)
                pm10 = components.get('pm10', 0)
                no2 = components.get('no2', 0)
                so2 = components.get('so2', 0)
                co = components.get('co', 0) / 1000
                o3 = components.get('o3', 0)
                
                aqi = calculate_aqi(pm25, pm10, no2, so2, co, o3)
                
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
                    temperature=0,  # Not available in forecast
                    humidity=0,
                    wind_speed=0,
                    wind_direction=0,
                    pressure=0
                )
                
                measurements.append(measurement)
            
            return measurements
            
        except requests.RequestException as e:
            print(f"Error fetching air quality forecast: {e}")
            return []
    
    def get_historical_air_quality(self, lat: float, lon: float, location_name: str, days: int = 7) -> List[AirQualityMeasurement]:
        """Fetch historical air quality data"""
        try:
            measurements = []
            end_time = datetime.now()
            
            for i in range(days):
                date = end_time - timedelta(days=i)
                start_timestamp = int(date.timestamp())
                end_timestamp = int((date + timedelta(hours=1)).timestamp())
                
                history_url = f"{self.air_pollution_url}/history"
                params = {
                    'lat': lat,
                    'lon': lon,
                    'start': start_timestamp,
                    'end': end_timestamp,
                    'appid': self.api_key
                }
                
                response = requests.get(history_url, params=params)
                response.raise_for_status()
                data = response.json()
                
                if data['list']:
                    item = data['list'][0]  # Take first available measurement
                    components = item['components']
                    timestamp = datetime.fromtimestamp(item['dt'])
                    
                    pm25 = components.get('pm2_5', 0)
                    pm10 = components.get('pm10', 0)
                    no2 = components.get('no2', 0)
                    so2 = components.get('so2', 0)
                    co = components.get('co', 0) / 1000
                    o3 = components.get('o3', 0)
                    
                    aqi = calculate_aqi(pm25, pm10, no2, so2, co, o3)
                    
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
                        temperature=0,
                        humidity=0,
                        wind_speed=0,
                        wind_direction=0,
                        pressure=0
                    )
                    
                    measurements.append(measurement)
            
            return measurements
            
        except requests.RequestException as e:
            print(f"Error fetching historical air quality data: {e}")
            return []
    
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
                'pressure': measurement.pressure
            }
            
            collection.insert_one(measurement_dict)
            print(f"Stored measurement for {measurement.location} at {measurement.timestamp}")
            
        except Exception as e:
            print(f"Error storing measurement: {e}")

# Service instance
openweather_service = OpenWeatherService()
