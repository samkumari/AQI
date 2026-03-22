"""
Real-Time Air Quality Data Collector
Fetches current AQI data from OpenWeather API and updates the database
"""

import os
import sys
import requests
from datetime import datetime
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Add project root to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from config.database import db_config
from models.air_quality_models import calculate_aqi

# OpenWeather API configuration
API_KEY = os.getenv('OPENWEATHER_API_KEY')
BASE_URL = "https://api.openweathermap.org/data/2.5"

# Indian cities to monitor
CITIES = [
    {"name": "Delhi", "lat": 28.6139, "lon": 77.2090},
    {"name": "Mumbai", "lat": 19.0760, "lon": 72.8777},
    {"name": "Bangalore", "lat": 12.9716, "lon": 77.5946},
    {"name": "Chennai", "lat": 13.0827, "lon": 80.2707},
    {"name": "Kolkata", "lat": 22.5726, "lon": 88.3639},
    {"name": "Hyderabad", "lat": 17.3850, "lon": 78.4867},
    {"name": "Pune", "lat": 18.5204, "lon": 73.8567}
]

def fetch_current_aqi(city):
    """Fetch current air quality data for a city"""
    try:
        # Air pollution endpoint
        pollution_url = f"{BASE_URL}/air_pollution"
        pollution_params = {
            'lat': city['lat'],
            'lon': city['lon'],
            'appid': API_KEY
        }
        
        print(f"\nFetching data for {city['name']}...")
        print(f"URL: {pollution_url}")
        print(f"Params: lat={city['lat']}, lon={city['lon']}")
        
        # Get air pollution data
        pollution_response = requests.get(pollution_url, params=pollution_params, timeout=10)
        print(f"Status Code: {pollution_response.status_code}")
        
        if pollution_response.status_code != 200:
            print(f"Error: {pollution_response.text}")
            return None
            
        pollution_data = pollution_response.json()
        
        # Weather endpoint
        weather_url = f"{BASE_URL}/weather"
        weather_params = {
            'lat': city['lat'],
            'lon': city['lon'],
            'appid': API_KEY,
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
        
        print(f"✅ {city['name']}: AQI = {aqi}, PM2.5 = {pm25:.2f}, PM10 = {pm10:.2f}")
        return measurement
        
    except requests.RequestException as e:
        print(f"❌ Error fetching data for {city['name']}: {e}")
        return None
    except Exception as e:
        print(f"❌ Error processing data for {city['name']}: {e}")
        import traceback
        traceback.print_exc()
        return None

def store_measurement(measurement):
    """Store measurement in database"""
    try:
        db = db_config.connect()
        collection = db['air_quality_measurements']
        collection.insert_one(measurement)
        print(f"   💾 Stored to database")
        return True
    except Exception as e:
        print(f"   ❌ Error storing measurement: {e}")
        return False

def collect_all_cities():
    """Collect data for all cities"""
    print("="*60)
    print("🌍 Real-Time Air Quality Data Collection")
    print("="*60)
    print(f"Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"API Key: {API_KEY[:10]}..." if API_KEY else "API Key: NOT SET")
    
    if not API_KEY:
        print("\n❌ ERROR: OPENWEATHER_API_KEY not set in .env file")
        return
    
    success_count = 0
    fail_count = 0
    
    for city in CITIES:
        measurement = fetch_current_aqi(city)
        if measurement:
            if store_measurement(measurement):
                success_count += 1
            else:
                fail_count += 1
        else:
            fail_count += 1
    
    print("\n" + "="*60)
    print(f"✅ Successfully collected: {success_count}/{len(CITIES)}")
    print(f"❌ Failed: {fail_count}/{len(CITIES)}")
    print("="*60)

if __name__ == "__main__":
    collect_all_cities()
