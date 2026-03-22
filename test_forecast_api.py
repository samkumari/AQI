import requests
import json

print("Testing Forecast API for Hyderabad...")
print("=" * 60)

try:
    url = "http://localhost:5000/api/forecast/Hyderabad?hours=24&model=ensemble"
    print(f"\nCalling: {url}")
    print("Waiting for response (this may take 10-30 seconds)...")
    
    response = requests.get(url, timeout=60)
    
    print(f"\nStatus Code: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        print("\n✅ SUCCESS!")
        print(f"Model Type: {data.get('data', {}).get('model_type', 'N/A')}")
        print(f"Forecast Horizon: {data.get('data', {}).get('forecast_horizon', 'N/A')}")
        print(f"Number of Forecasts: {len(data.get('data', {}).get('forecasts', []))}")
        if data.get('data', {}).get('forecasts'):
            first_forecast = data['data']['forecasts'][0]
            print(f"\nFirst Forecast:")
            print(f"  Timestamp: {first_forecast.get('timestamp', 'N/A')}")
            print(f"  Predicted AQI: {first_forecast.get('predicted_aqi', 'N/A')}")
            print(f"  Confidence: {first_forecast.get('confidence_score', 'N/A')}")
    else:
        print(f"\n❌ ERROR: {response.status_code}")
        print(f"Response: {response.text}")
        
except requests.exceptions.Timeout:
    print("\n❌ TIMEOUT: The API took too long to respond (>60 seconds)")
    print("This usually means the ML models are taking too long to train/predict.")
    
except Exception as e:
    print(f"\n❌ ERROR: {e}")
    import traceback
    traceback.print_exc()
