import schedule
import time
from datetime import datetime
from services.openweather_service import openweather_service
from config.database import db_config

class DataCollector:
    def __init__(self):
        self.locations = [
            {"name": "New York", "lat": 40.7128, "lon": -74.0060},
            {"name": "Los Angeles", "lat": 34.0522, "lon": -118.2437},
            {"name": "Chicago", "lat": 41.8781, "lon": -87.6298}
        ]
    
    def collect_current_data(self):
        """Collect current air quality data for all locations"""
        print(f"Starting data collection at {datetime.now()}")
        
        for location in self.locations:
            try:
                measurement = openweather_service.get_current_air_quality(
                    location["lat"], 
                    location["lon"], 
                    location["name"]
                )
                
                if measurement:
                    openweather_service.store_measurement(measurement)
                    print(f"Collected data for {location['name']}: AQI {measurement.aqi}")
                else:
                    print(f"Failed to collect data for {location['name']}")
                    
            except Exception as e:
                print(f"Error collecting data for {location['name']}: {e}")
        
        print("Data collection completed")
    
    def collect_historical_data(self, days: int = 30):
        """Collect historical data for model training"""
        print(f"Collecting {days} days of historical data...")
        
        for location in self.locations:
            try:
                measurements = openweather_service.get_historical_air_quality(
                    location["lat"],
                    location["lon"],
                    location["name"],
                    days
                )
                
                for measurement in measurements:
                    openweather_service.store_measurement(measurement)
                
                print(f"Collected {len(measurements)} historical measurements for {location['name']}")
                
            except Exception as e:
                print(f"Error collecting historical data for {location['name']}: {e}")
    
    def start_scheduled_collection(self):
        """Start scheduled data collection"""
        # Collect data every hour
        schedule.every().hour.do(self.collect_current_data)
        
        print("Started scheduled data collection (every hour)")
        
        while True:
            schedule.run_pending()
            time.sleep(60)  # Check every minute

# Collector instance
data_collector = DataCollector()

if __name__ == "__main__":
    # Collect initial historical data
    data_collector.collect_historical_data(7)
    
    # Start scheduled collection
    data_collector.start_scheduled_collection()
