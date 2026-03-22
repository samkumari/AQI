"""
Setup Indian Cities and Generate Historical Data
This script adds major Indian cities to the database and generates
14 days of historical AQI data to enable immediate 7-day forecasts.
"""

import os
import sys
from datetime import datetime, timedelta
import random
import numpy as np

# Add project root to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from config.database import db_config
from dotenv import load_dotenv

load_dotenv()

# Major Indian cities with coordinates
INDIAN_CITIES = [
    {
        "city_name": "Delhi",
        "coordinates": {"lat": 28.6139, "lon": 77.2090},
        "country": "India",
        "population": 32900000
    },
    {
        "city_name": "Mumbai",
        "coordinates": {"lat": 19.0760, "lon": 72.8777},
        "country": "India",
        "population": 20700000
    },
    {
        "city_name": "Bangalore",
        "coordinates": {"lat": 12.9716, "lon": 77.5946},
        "country": "India",
        "population": 12800000
    },
    {
        "city_name": "Chennai",
        "coordinates": {"lat": 13.0827, "lon": 80.2707},
        "country": "India",
        "population": 11000000
    },
    {
        "city_name": "Kolkata",
        "coordinates": {"lat": 22.5726, "lon": 88.3639},
        "country": "India",
        "population": 15000000
    },
    {
        "city_name": "Hyderabad",
        "coordinates": {"lat": 17.3850, "lon": 78.4867},
        "country": "India",
        "population": 10500000
    },
    {
        "city_name": "Pune",
        "coordinates": {"lat": 18.5204, "lon": 73.8567},
        "country": "India",
        "population": 7400000
    }
]

def add_indian_cities():
    """Add Indian cities to the locations collection"""
    try:
        db = db_config.connect()
        locations_collection = db['locations']
        
        # Remove existing locations
        locations_collection.delete_many({})
        
        # Insert Indian cities
        result = locations_collection.insert_many(INDIAN_CITIES)
        print(f"✅ Added {len(result.inserted_ids)} Indian cities to database")
        
        for city in INDIAN_CITIES:
            print(f"   - {city['city_name']}: ({city['coordinates']['lat']}, {city['coordinates']['lon']})")
        
        return True
    except Exception as e:
        print(f"❌ Error adding cities: {e}")
        return False

def generate_realistic_aqi_pattern(base_aqi, hours):
    """Generate realistic AQI pattern with daily cycles and trends"""
    aqi_values = []
    
    for hour in range(hours):
        # Daily cycle (higher in morning/evening, lower at night)
        hour_of_day = hour % 24
        daily_factor = 1.0
        if 6 <= hour_of_day <= 10:  # Morning peak
            daily_factor = 1.3
        elif 17 <= hour_of_day <= 21:  # Evening peak
            daily_factor = 1.4
        elif 0 <= hour_of_day <= 5:  # Night low
            daily_factor = 0.7
        
        # Weekly trend (slight improvement over time)
        trend_factor = 1.0 - (hour / (hours * 10))  # Very gradual improvement
        
        # Random variation
        noise = random.gauss(0, 5)
        
        # Calculate AQI
        aqi = base_aqi * daily_factor * trend_factor + noise
        aqi = max(20, min(300, aqi))  # Keep within reasonable bounds
        
        aqi_values.append(int(aqi))
    
    return aqi_values

def generate_pollutant_from_aqi(aqi):
    """Generate realistic pollutant values based on AQI"""
    # PM2.5 is typically the dominant pollutant in Indian cities
    if aqi <= 50:
        pm25 = random.uniform(0, 12)
    elif aqi <= 100:
        pm25 = random.uniform(12, 35.4)
    elif aqi <= 150:
        pm25 = random.uniform(35.4, 55.4)
    elif aqi <= 200:
        pm25 = random.uniform(55.4, 150.4)
    elif aqi <= 300:
        pm25 = random.uniform(150.4, 250.4)
    else:
        pm25 = random.uniform(250.4, 350.4)
    
    # Other pollutants (proportional to PM2.5)
    pm10 = pm25 * random.uniform(1.3, 1.8)
    no2 = pm25 * random.uniform(0.3, 0.6)
    so2 = pm25 * random.uniform(0.1, 0.3)
    co = pm25 * random.uniform(0.02, 0.05)
    o3 = random.uniform(20, 80)
    
    return {
        'pm25': round(pm25, 2),
        'pm10': round(pm10, 2),
        'no2': round(no2, 2),
        'so2': round(so2, 2),
        'co': round(co, 3),
        'o3': round(o3, 2)
    }

def populate_historical_data(days=14):
    """Generate and store historical AQI data for all Indian cities"""
    try:
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Clear existing measurements
        measurements_collection.delete_many({})
        
        hours = days * 24 + 1  # Add 1 extra hour to ensure we have enough data
        end_time = datetime.now()
        
        total_records = 0
        
        # Base AQI for each city (realistic Indian city values)
        city_base_aqi = {
            "Delhi": 180,      # Typically high pollution
            "Mumbai": 120,     # Moderate
            "Bangalore": 90,   # Better air quality
            "Chennai": 85,     # Coastal, better air
            "Kolkata": 140,    # Industrial, higher pollution
            "Hyderabad": 95,   # Moderate
            "Pune": 100        # Moderate
        }
        
        for city in INDIAN_CITIES:
            city_name = city['city_name']
            base_aqi = city_base_aqi.get(city_name, 100)
            
            print(f"\n📊 Generating {hours} hours of data for {city_name}...")
            
            # Generate AQI pattern
            aqi_values = generate_realistic_aqi_pattern(base_aqi, hours)
            
            # Create measurements
            measurements = []
            for hour in range(hours):
                timestamp = end_time - timedelta(hours=(hours - hour - 1))  # Include current hour
                aqi = aqi_values[hour]
                pollutants = generate_pollutant_from_aqi(aqi)
                
                measurement = {
                    'location': city_name,
                    'timestamp': timestamp,
                    'aqi': aqi,
                    **pollutants,
                    'temperature': random.uniform(20, 35),
                    'humidity': random.uniform(40, 80),
                    'wind_speed': random.uniform(2, 15),
                    'wind_direction': random.uniform(0, 360),
                    'pressure': random.uniform(1005, 1020),
                    'data_source': 'Generated'
                }
                measurements.append(measurement)
            
            # Insert in batches
            measurements_collection.insert_many(measurements)
            total_records += len(measurements)
            
            print(f"   ✅ Added {len(measurements)} measurements")
            print(f"   📈 AQI range: {min(aqi_values)} - {max(aqi_values)}")
            print(f"   📊 Average AQI: {sum(aqi_values) // len(aqi_values)}")
        
        print(f"\n✅ Total records added: {total_records}")
        print(f"✅ Data spans {days} days ({hours} hours)")
        
        return True
    except Exception as e:
        print(f"❌ Error generating historical data: {e}")
        import traceback
        traceback.print_exc()
        return False

def verify_data():
    """Verify that data was added correctly"""
    try:
        db = db_config.connect()
        locations_collection = db['locations']
        measurements_collection = db['air_quality_measurements']
        
        print("\n" + "="*60)
        print("📊 DATABASE VERIFICATION")
        print("="*60)
        
        # Check locations
        location_count = locations_collection.count_documents({})
        print(f"\n✅ Locations in database: {location_count}")
        
        # Check measurements per city
        print(f"\n📈 Measurements per city:")
        for city in INDIAN_CITIES:
            count = measurements_collection.count_documents({"location": city['city_name']})
            latest = measurements_collection.find_one(
                {"location": city['city_name']},
                sort=[("timestamp", -1)]
            )
            oldest = measurements_collection.find_one(
                {"location": city['city_name']},
                sort=[("timestamp", 1)]
            )
            
            if latest and oldest:
                print(f"   {city['city_name']:12} - {count:4} records | Latest AQI: {latest['aqi']:3} | Oldest: {oldest['timestamp'].strftime('%Y-%m-%d %H:%M')}")
        
        print("\n" + "="*60)
        print("✅ Database setup complete! 7-day forecasts are now available.")
        print("="*60)
        
        return True
    except Exception as e:
        print(f"❌ Error verifying data: {e}")
        return False

if __name__ == "__main__":
    print("🇮🇳 Setting up Indian Cities Air Quality System")
    print("="*60)
    
    # Step 1: Add cities
    print("\n📍 Step 1: Adding Indian cities to database...")
    if not add_indian_cities():
        print("❌ Failed to add cities. Exiting.")
        sys.exit(1)
    
    # Step 2: Generate historical data
    print("\n📊 Step 2: Generating 14 days of historical data...")
    if not populate_historical_data(days=14):
        print("❌ Failed to generate historical data. Exiting.")
        sys.exit(1)
    
    # Step 3: Verify
    print("\n✅ Step 3: Verifying database...")
    verify_data()
    
    print("\n🎉 Setup complete! You can now:")
    print("   1. Navigate to http://localhost:3000")
    print("   2. Select any Indian city from the dropdown")
    print("   3. View 7-day AQI forecasts immediately")
    print("\n💡 The system will continue collecting real-time data from WAQI/OpenWeather")
