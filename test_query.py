from pymongo import MongoClient
from datetime import datetime, timedelta

client = MongoClient('mongodb://localhost:27017/')
db = client['air_quality_db']

# Check what exact location names are in the database
locations = db['air_quality_measurements'].distinct('location')
print("Locations in database:")
for loc in locations:
    count = db['air_quality_measurements'].count_documents({'location': loc})
    print(f"  '{loc}': {count} measurements")

# Test the query that the API uses for "Delhi"
print("\n--- Testing API query for 'Delhi' ---")
end_date = datetime.now()
start_date = end_date - timedelta(days=14)

cursor = db['air_quality_measurements'].find({
    "location": "Delhi",
    "timestamp": {"$gte": start_date, "$lte": end_date}
}).sort("timestamp", 1)

results = list(cursor)
print(f"Found {len(results)} measurements for 'Delhi'")

# Test for "New Delhi"
print("\n--- Testing API query for 'New Delhi' ---")
cursor2 = db['air_quality_measurements'].find({
    "location": "New Delhi",
    "timestamp": {"$gte": start_date, "$lte": end_date}
}).sort("timestamp", 1)

results2 = list(cursor2)
print(f"Found {len(results2)} measurements for 'New Delhi'")
