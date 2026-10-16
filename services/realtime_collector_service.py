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
        """Fetch recent rolling pollutant averages and the CPCB-method estimate."""
        from services.openmeteo_service import fetch_openmeteo_realtime
        return fetch_openmeteo_realtime(city)
    
    def store_measurement(self, measurement: Dict) -> bool:
        """Store measurement in database"""
        try:
            from services.openmeteo_service import store_measurements
            return store_measurements([measurement]) > 0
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
