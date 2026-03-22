import sys
import os
from datetime import datetime, timedelta

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from config.database import db_config

db = db_config.connect()
measurements = db['air_quality_measurements']

# Simple count for Hyderabad
end_date = datetime.now()
start_date = end_date - timedelta(days=14)

count = measurements.count_documents({
    "location": "Hyderabad",
    "timestamp": {"$gte": start_date, "$lte": end_date}
})

print(f"Hyderabad measurements (last 14 days): {count}")
print(f"Required: 336")
print(f"Status: {'OK' if count >= 336 else 'INSUFFICIENT - Need ' + str(336 - count) + ' more'}")

# Check total for all locations
total = measurements.count_documents({
    "timestamp": {"$gte": start_date, "$lte": end_date}
})
print(f"\nTotal measurements (all locations): {total}")

# Get all locations
locations = measurements.distinct("location")
print(f"\nLocations in database: {', '.join(locations)}")
