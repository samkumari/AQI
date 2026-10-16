"""Create database indexes and upsert the monitored Indian city locations."""

import os
import sys

from dotenv import load_dotenv

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(PROJECT_ROOT, ".env"))
sys.path.append(PROJECT_ROOT)

from config.database import db_config

INDIAN_CITIES = [
    {"city_name": "Delhi", "coordinates": {"lat": 28.6139, "lon": 77.2090}, "country": "India", "population": 32900000},
    {"city_name": "Mumbai", "coordinates": {"lat": 19.0760, "lon": 72.8777}, "country": "India", "population": 20700000},
    {"city_name": "Bangalore", "coordinates": {"lat": 12.9716, "lon": 77.5946}, "country": "India", "population": 12800000},
    {"city_name": "Chennai", "coordinates": {"lat": 13.0827, "lon": 80.2707}, "country": "India", "population": 11000000},
    {"city_name": "Kolkata", "coordinates": {"lat": 22.5726, "lon": 88.3639}, "country": "India", "population": 15000000},
    {"city_name": "Hyderabad", "coordinates": {"lat": 17.3850, "lon": 78.4867}, "country": "India", "population": 10500000},
    {"city_name": "Pune", "coordinates": {"lat": 18.5204, "lon": 73.8567}, "country": "India", "population": 7400000},
]


def setup_database():
    db = db_config.connect()
    if db is None:
        raise ConnectionError("Could not connect to MongoDB")

    db["air_quality_measurements"].create_index([("location", 1), ("timestamp", -1)])
    db["air_quality_measurements"].create_index([("timestamp", -1)])
    db["weather_data"].create_index([("location", 1), ("timestamp", -1)])
    db["predictions"].create_index([("location", 1), ("prediction_date", -1)])
    db["health_risks"].create_index([("location", 1), ("timestamp", -1)])

    locations = db["locations"]
    locations.create_index([("city_name", 1)])
    for city in INDIAN_CITIES:
        locations.update_one(
            {"city_name": city["city_name"]},
            {"$set": city},
            upsert=True,
        )

    print("Database indexes are ready; upserted {} Indian city locations.".format(
        len(INDIAN_CITIES)
    ))


if __name__ == "__main__":
    setup_database()
