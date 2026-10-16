#!/usr/bin/env python3
"""Upsert Indian city locations and seed hourly measurements from Open-Meteo."""

import os
import sys
from datetime import datetime

from dotenv import load_dotenv

PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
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


def add_indian_cities():
    """Insert or update monitored Indian cities without deleting other locations."""
    db = db_config.connect()
    if db is None:
        raise ConnectionError("Could not connect to MongoDB")

    locations = db["locations"]
    for city in INDIAN_CITIES:
        locations.update_one(
            {"city_name": city["city_name"]},
            {"$set": city},
            upsert=True,
        )
    print("Upserted {} Indian city locations.".format(len(INDIAN_CITIES)))
    return True


def populate_historical_data(days=14):
    """Seed recent real hourly measurements from the free Open-Meteo API."""
    from services.openmeteo_service import seed_historical_data

    results = seed_historical_data(days=days)
    failures = [name for name, result in results.items() if result.get("error")]
    total_stored = sum(result.get("stored", 0) for result in results.values())
    print("Stored {} Open-Meteo measurements.".format(total_stored))
    if failures:
        print("Seeding failed for: {}".format(", ".join(failures)))
        return False
    return True


def verify_data():
    """Report location and trusted-measurement counts for each monitored city."""
    db = db_config.connect()
    if db is None:
        raise ConnectionError("Could not connect to MongoDB")

    locations = db["locations"]
    measurements = db["air_quality_measurements"]
    for city in INDIAN_CITIES:
        name = city["city_name"]
        query = {
            "location": name,
            "data_source": "Open-Meteo CAMS model estimate",
            "timestamp": {"$lte": datetime.utcnow()},
        }
        count = measurements.count_documents(query)
        latest = measurements.find_one(query, sort=[("timestamp", -1)])
        latest_aqi = latest.get("aqi") if latest else "n/a"
        print("{}: {} locations tracked; {} trusted measurements; latest AQI {}".format(
            name,
            locations.count_documents({"city_name": name}),
            count,
            latest_aqi,
        ))
    return True


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--days", type=int, default=14, help="Historical days to fetch (1-30)")
    args = parser.parse_args()
    if not 1 <= args.days <= 30:
        parser.error("--days must be between 1 and 30")

    add_indian_cities()
    if not populate_historical_data(days=args.days):
        raise SystemExit(1)
    verify_data()
