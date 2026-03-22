import requests
import json

print("Testing ARIMA Forecast API (faster than ensemble)...")
print("=" * 60)

try:
    url = "http://localhost:5000/api/forecast/Hyderabad?hours=24&model=arima"
    print(f"\nCalling: {url}")
    print("Waiting for response...")
    
    response = requests.get(url, timeout=30)
    
    print(f"\nStatus Code: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        print("\n✅ SUCCESS!")
        print(json.dumps(data, indent=2)[:500])
    else:
        print(f"\n❌ ERROR: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
except Exception as e:
    print(f"\n❌ ERROR: {e}")
