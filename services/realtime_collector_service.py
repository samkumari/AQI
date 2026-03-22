"""
Real-Time Data Collector Service
Automated service to collect real-time AQI data from OpenWeather API
"""

import os
import sys
import time
import schedule
import requests
from datetime import datetime
from typing import Dict, List
from dotenv import load_dotenv

load_dotenv()

# Add project root to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config.database import db_config
from models.air_quality_models import calculate_aqi

class RealtimeCollectorService:
    def __init__(self):
        self.api_key = os.getenv('OPENWEATHER_API_KEY')
        self.base_url = "https://api.openweathermap.org/data/2.5"
        self.is_running = False
        
        # Indian cities to monitor
        self.cities = [
            {"name": "Delhi", "lat": 28.6139, "lon": 77.2090},
            {"name": "Mumbai", "lat": 19.0760, "lon": 72.8777},
            {"name": "Bangalore", "lat": 12.9716, "lon": 77.5946},
            {"name": "Chennai", "lat": 13.0827, "lon": 80.2707},
            {"name": "Kolkata", "lat": 22.5726, "lon": 88.3639},
            {"name": "Hyderabad", "lat": 17.3850, "lon": 78.4867},
            {"name": "Pune", "lat": 18.5204, "lon": 73.8567}
        ]
    
    def fetch_current_aqi(self, city: Dict) -> Dict:
        """Fetch current air quality data for a city"""
        try:
            # Air pollution endpoint
            pollution_url = f"{self.base_url}/air_pollution"
            pollution_params = {
                'lat': city['lat'],
                'lon': city['lon'],
                'appid': self.api_key
            }
            
            # Get air pollution data
            pollution_response = requests.get(pollution_url, params=pollution_params, timeout=10)
            
            if pollution_response.status_code != 200:
                print(f"Error fetching data for {city['name']}: {pollution_response.status_code}")
                return None
                
            pollution_data = pollution_response.json()
            
            # Weather endpoint
            weather_url = f"{self.base_url}/weather"
            weather_params = {
                'lat': city['lat'],
                'lon': city['lon'],
                'appid': self.api_key,
                'units': 'metric'
            }
            
            weather_response = requests.get(weather_url, params=weather_params, timeout=10)
            weather_data = weather_response.json() if weather_response.status_code == 200 else {}
            
            # Extract pollution components
            components = pollution_data['list'][0]['components']
            
            # Convert units and calculate AQI
            pm25 = components.get('pm2_5', 0)
            pm10 = components.get('pm10', 0)
            no2 = components.get('no2', 0)
            so2 = components.get('so2', 0)
            co = components.get('co', 0) / 1000  # Convert to mg/m³
            o3 = components.get('o3', 0)
            
            aqi = calculate_aqi(pm25, pm10, no2, so2, co, o3)
            
            # Create measurement object
            measurement = {
                'location': city['name'],
                'timestamp': datetime.now(),
                'pm25': pm25,
                'pm10': pm10,
                'no2': no2,
                'so2': so2,
                'co': co,
                'o3': o3,
                'aqi': aqi,
                'temperature': weather_data.get('main', {}).get('temp', 0),
                'humidity': weather_data.get('main', {}).get('humidity', 0),
                'wind_speed': weather_data.get('wind', {}).get('speed', 0),
                'wind_direction': weather_data.get('wind', {}).get('deg', 0),
                'pressure': weather_data.get('main', {}).get('pressure', 0),
                'data_source': 'OpenWeather'
            }
            
            return measurement
            
        except Exception as e:
            print(f"Error processing data for {city['name']}: {e}")
            return None
    
    def store_measurement(self, measurement: Dict) -> bool:
        """Store measurement in database"""
        try:
            db = db_config.connect()
            collection = db['air_quality_measurements']
            collection.insert_one(measurement)
            return True
        except Exception as e:
            print(f"Error storing measurement: {e}")
            return False
    
    def collect_all_cities(self) -> Dict:
        """Collect data for all cities"""
        print(f"\n[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] Starting data collection...")
        
        success_count = 0
        fail_count = 0
        results = []
        
        for city in self.cities:
            measurement = self.fetch_current_aqi(city)
            if measurement:
                if self.store_measurement(measurement):
                    success_count += 1
                    results.append({
                        'city': city['name'],
                        'aqi': measurement['aqi'],
                        'status': 'success'
                    })
                    print(f"✅ {city['name']}: AQI = {measurement['aqi']}")
                else:
                    fail_count += 1
                    results.append({
                        'city': city['name'],
                        'status': 'storage_failed'
                    })
            else:
                fail_count += 1
                results.append({
                    'city': city['name'],
                    'status': 'fetch_failed'
                })
        
        print(f"Completed: {success_count} success, {fail_count} failed\n")
        
        return {
            'timestamp': datetime.now().isoformat(),
            'success_count': success_count,
            'fail_count': fail_count,
            'total': len(self.cities),
            'results': results
        }
    
    def start_scheduled_collection(self, interval_minutes: int = 60):
        """Start automated data collection at specified interval"""
        print(f"Starting automated data collection (every {interval_minutes} minutes)...")
        
        # Run immediately
        self.collect_all_cities()
        
        # Schedule periodic collection
        schedule.every(interval_minutes).minutes.do(self.collect_all_cities)
        
        self.is_running = True
        
        while self.is_running:
            schedule.run_pending()
            time.sleep(1)
    
    def stop_collection(self):
        """Stop automated data collection"""
        self.is_running = False
        schedule.clear()
        print("Data collection stopped")
    
    def get_status(self) -> Dict:
        """Get collector service status"""
        return {
            'is_running': self.is_running,
            'cities_monitored': len(self.cities),
            'cities': [city['name'] for city in self.cities],
            'api_key_configured': bool(self.api_key)
        }

# Service instance
realtime_collector_service = RealtimeCollectorService()

if __name__ == "__main__":
    # Run as standalone service
    print("Real-Time AQI Data Collector")
    print("=" * 60)
    
    try:
        realtime_collector_service.start_scheduled_collection(interval_minutes=60)
    except KeyboardInterrupt:
        print("\nStopping data collection...")
        realtime_collector_service.stop_collection()
