import sys
import os
from datetime import datetime, timedelta

# Add project root to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from config.database import db_config

print("Checking Historical Data for Forecast...")
print("=" * 60)

try:
    db = db_config.connect()
    measurements_collection = db['air_quality_measurements']
    
    # Check for Hyderabad data
    location = "Hyderabad"
    
    # Get date range
    end_date = datetime.now()
    start_date = end_date - timedelta(days=14)
    
    print(f"\nLocation: {location}")
    print(f"Date Range: {start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}")
    
    # Count measurements
    count = measurements_collection.count_documents({
        "location": location,
        "timestamp": {"$gte": start_date, "$lte": end_date}
    })
    
    print(f"\nTotal measurements in last 14 days: {count}")
    print(f"Required for 7-day forecast: ~336 (14 days * 24 hours)")
    
    if count < 336:
        print(f"\nWARNING: Insufficient data! Need at least 336 measurements, have {count}")
        print("This is why the forecast is not showing.")
    else:
        print(f"\nSUCCESS: Sufficient data available for forecasting")
    
    # Get latest measurement
    latest = measurements_collection.find_one(
        {"location": location},
        sort=[("timestamp", -1)]
    )
    
    if latest:
        print(f"\nLatest measurement:")
        print(f"  Timestamp: {latest['timestamp']}")
        print(f"  AQI: {latest['aqi']}")
    else:
        print(f"\nERROR: No measurements found for {location}")
    
    # Check all available locations
    print(f"\n\nAll available locations:")
    locations = measurements_collection.distinct("location")
    for loc in locations:
        loc_count = measurements_collection.count_documents({
            "location": loc,
            "timestamp": {"$gte": start_date, "$lte": end_date}
        })
        status = "OK" if loc_count >= 336 else "INSUFFICIENT"
        print(f"  {loc}: {loc_count} measurements [{status}]")
    
except Exception as e:
    print(f"\nERROR: {e}")
    import traceback
    traceback.print_exc()
