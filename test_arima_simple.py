import requests
import json

print("Testing ARIMA 24h Forecast for Hyderabad...")
print("=" * 60)

try:
    url = "http://localhost:5000/api/forecast/Hyderabad?hours=24&model=arima"
    print(f"URL: {url}")
    print("Waiting for response (may take 10-30 seconds)...")
    
    response = requests.get(url, timeout=60)
    
    print(f"\nStatus Code: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        forecasts = data.get('data', {}).get('forecasts', [])
        print(f"\n✅ SUCCESS!")
        print(f"Number of forecasts: {len(forecasts)}")
        print(f"Model type: {data.get('data', {}).get('model_type', 'N/A')}")
        
        if forecasts:
            print(f"\nFirst 3 forecasts:")
            for i, f in enumerate(forecasts[:3]):
                print(f"  {i+1}. Time: {f.get('timestamp', 'N/A')[:16]}, AQI: {f.get('predicted_aqi', 'N/A')}, Confidence: {f.get('confidence_score', 0):.2f}")
    else:
        print(f"\n❌ ERROR")
        print(response.text[:500])
        
except requests.exceptions.Timeout:
    print("\n❌ TIMEOUT - API took longer than 60 seconds")
except Exception as e:
    print(f"\n❌ ERROR: {e}")
