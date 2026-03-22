"""
Quick Forecast API Diagnostic
Tests the forecast endpoint with different configurations to find the issue
"""
import requests
import time

def test_forecast(location="Hyderabad", hours=24, model="arima"):
    """Test forecast API with specific parameters"""
    url = f"http://localhost:5000/api/forecast/{location}?hours={hours}&model={model}"
    print(f"\n{'='*60}")
    print(f"Testing: {model.upper()} model, {hours}h forecast for {location}")
    print(f"URL: {url}")
    print(f"{'='*60}")
    
    try:
        start_time = time.time()
        response = requests.get(url, timeout=120)  # 2 minute timeout
        elapsed = time.time() - start_time
        
        print(f"✅ Response received in {elapsed:.2f} seconds")
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            forecasts = data.get('data', {}).get('forecasts', [])
            print(f"✅ SUCCESS! Got {len(forecasts)} forecast points")
            if forecasts:
                print(f"First forecast AQI: {forecasts[0].get('predicted_aqi', 'N/A')}")
            return True
        else:
            print(f"❌ ERROR {response.status_code}")
            error_data = response.json()
            print(f"Error: {error_data.get('error', 'Unknown error')}")
            return False
            
    except requests.exceptions.Timeout:
        print(f"❌ TIMEOUT after 120 seconds")
        return False
    except Exception as e:
        print(f"❌ EXCEPTION: {e}")
        return False

# Test different configurations
print("FORECAST API DIAGNOSTIC TEST")
print("="*60)

# Test 1: ARIMA with 24 hours (fastest)
test_forecast("Hyderabad", 24, "arima")

# Test 2: ARIMA with 168 hours (7 days)
# test_forecast("Hyderabad", 168, "arima")

# Test 3: LSTM with 24 hours
# test_forecast("Hyderabad", 24, "lstm")

# Test 4: Ensemble with 24 hours
# test_forecast("Hyderabad", 24, "ensemble")

print("\n" + "="*60)
print("DIAGNOSTIC COMPLETE")
print("="*60)
