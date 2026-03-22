from pymongo import MongoClient
from datetime import datetime, timedelta

client = MongoClient('mongodb://localhost:27017/')
db = client['air_quality_db']

# Check Delhi data
delhi_count = db['air_quality_measurements'].count_documents({'location': 'Delhi'})
print(f'Delhi measurements: {delhi_count}')

if delhi_count > 0:
    oldest = list(db['air_quality_measurements'].find({'location': 'Delhi'}).sort('timestamp', 1).limit(1))[0]
    newest = list(db['air_quality_measurements'].find({'location': 'Delhi'}).sort('timestamp', -1).limit(1))[0]
    print(f'Oldest: {oldest["timestamp"]}')
    print(f'Newest: {newest["timestamp"]}')
    hours = (newest['timestamp'] - oldest['timestamp']).total_seconds() / 3600
    print(f'Hours span: {hours:.1f}')
    print(f'Sample AQI values: {[oldest["aqi"], newest["aqi"]]}')

# Check all cities
print('\n--- All Cities ---')
for city in ['Delhi', 'Mumbai', 'Bangalore', 'Chennai', 'Kolkata', 'Hyderabad', 'Pune']:
    count = db['air_quality_measurements'].count_documents({'location': city})
    print(f'{city}: {count} measurements')
