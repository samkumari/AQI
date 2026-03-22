import pymongo
from datetime import datetime, timedelta
import os

# MongoDB connection
client = pymongo.MongoClient(os.getenv('MONGODB_URI', 'mongodb://localhost:27017/'))
db = client['air_quality_db']

# Create collections and indexes
def setup_database():
    # Air Quality Measurements Collection
    air_quality = db['air_quality_measurements']
    air_quality.create_index([("location", 1), ("timestamp", -1)])
    air_quality.create_index([("timestamp", -1)])
    
    # Weather Data Collection
    weather_data = db['weather_data']
    weather_data.create_index([("location", 1), ("timestamp", -1)])
    
    # Predictions Collection
    predictions = db['predictions']
    predictions.create_index([("location", 1), ("prediction_date", -1)])
    
    # Health Risk Assessments Collection
    health_risks = db['health_risks']
    health_risks.create_index([("location", 1), ("timestamp", -1)])
    
    # Locations Collection
    locations = db['locations']
    locations.create_index([("city_name", 1)])
    
    print("Database collections and indexes created successfully!")
    
    # Insert sample locations
    sample_locations = [
        {
            "city_name": "New York",
            "coordinates": {"lat": 40.7128, "lon": -74.0060},
            "population": 8336817,
            "timezone": "America/New_York"
        },
        {
            "city_name": "Los Angeles", 
            "coordinates": {"lat": 34.0522, "lon": -118.2437},
            "population": 3979576,
            "timezone": "America/Los_Angeles"
        },
        {
            "city_name": "Chicago",
            "coordinates": {"lat": 41.8781, "lon": -87.6298},
            "population": 2693976,
            "timezone": "America/Chicago"
        }
    ]
    
    locations.insert_many(sample_locations)
    print("Sample locations inserted!")

if __name__ == "__main__":
    setup_database()
