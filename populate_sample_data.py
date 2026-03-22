"""
Quick Fix: Populate Database with Sample Historical Data
This script generates sample AQI data for the past 14 days to enable immediate forecast testing
"""

import sys
import os
from datetime import datetime, timedelta
import random

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from config.database import db_config
from models.air_quality_models import calculate_aqi

# Cities to populate
CITIES = [
    {"name": "Delhi", "base_aqi": 150},
    {"name": "Mumbai", "base_aqi": 90},
    {"name": "Bangalore", "base_aqi": 70},
    {"name": "Chennai", "base_aqi": 80},
    {"name": "Kolkata", "base_aqi": 120},
    {"name": "Hyderabad", "base_aqi": 85},
    {"name": "Pune", "base_aqi": 75}
]

def generate_sample_measurement(city, timestamp):
    """Generate a realistic sample measurement"""
    base_aqi = city['base_aqi']
    
    # Add some variation (±30%)
    variation = random.uniform(0.7, 1.3)
    aqi = int(base_aqi * variation)
    
    # Generate pollutant values based on AQI
    # These are simplified conversions
    pm25 = aqi * 0.5 + random.uniform(-10, 10)
    pm10 = aqi * 0.8 + random.uniform(-15, 15)
    no2 = random.uniform(10, 80)
    so2 = random.uniform(5, 40)
    co = random.uniform(0.2, 2.0)
    o3 = random.uniform(20, 100)
    
    # Weather data
    temperature = random.uniform(15, 35)
    humidity = random.uniform(30, 80)
    wind_speed = random.uniform(1, 15)
    pressure = random.uniform(1000, 1020)
    
    return {
        'location': city['name'],
        'timestamp': timestamp,
        'pm25': max(0, pm25),
        'pm10': max(0, pm10),
        'no2': max(0, no2),
        'so2': max(0, so2),
        'co': max(0, co),
        'o3': max(0, o3),
        'aqi': aqi,
        'temperature': temperature,
        'humidity': humidity,
        'wind_speed': wind_speed,
        'wind_direction': random.randint(0, 360),
        'pressure': pressure,
        'data_source': 'Sample Data'
    }

def populate_historical_data(days=14):
    """Populate database with sample historical data"""
    print("=" * 60)
    print("Populating Database with Sample Historical Data")
    print("=" * 60)
    print(f"Days to populate: {days}")
    print(f"Cities: {len(CITIES)}")
    print(f"Expected measurements: {days * 24 * len(CITIES)}")
    print()
    
    db = db_config.connect()
    collection = db['air_quality_measurements']
    
    # Clear existing sample data
    result = collection.delete_many({'data_source': 'Sample Data'})
    print(f"Cleared {result.deleted_count} existing sample measurements")
    print()
    
    total_inserted = 0
    end_date = datetime.now()
    
    for city in CITIES:
        print(f"Populating {city['name']}...")
        measurements = []
        
        # Generate hourly measurements for the past N days
        for hour in range(days * 24):
            timestamp = end_date - timedelta(hours=hour)
            measurement = generate_sample_measurement(city, timestamp)
            measurements.append(measurement)
        
        # Insert in batch
        collection.insert_many(measurements)
        total_inserted += len(measurements)
        print(f"  ✓ Inserted {len(measurements)} measurements")
    
    print()
    print("=" * 60)
    print(f"✓ Successfully populated {total_inserted} measurements")
    print("=" * 60)
    print()
    print("You can now test the forecast API!")
    print("Example: http://localhost:5000/api/forecast/Hyderabad?hours=168&model=ensemble")

if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description='Populate database with sample historical data')
    parser.add_argument('--days', type=int, default=14, help='Number of days to populate (default: 14)')
    args = parser.parse_args()
    
    populate_historical_data(days=args.days)
