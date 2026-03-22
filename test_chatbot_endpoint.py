import requests
import json

# Test the chatbot endpoint
url = "http://localhost:5000/api/chatbot/message"

payload = {
    "session_id": "test_session",
    "message": "what are the precautions needed to take for children",
    "aqi": 82,
    "location": "Hyderabad",
    "pollutants": {
        "pm25": 30,
        "pm10": 50,
        "no2": 20,
        "so2": 10,
        "co": 0.5,
        "o3": 40
    }
}

print("Testing chatbot endpoint...")
print(f"URL: {url}")
print(f"Payload: {json.dumps(payload, indent=2)}")
print("\n" + "="*50 + "\n")

try:
    response = requests.post(url, json=payload, timeout=30)
    print(f"Status Code: {response.status_code}")
    print(f"\nResponse Headers:")
    for key, value in response.headers.items():
        print(f"  {key}: {value}")
    
    print(f"\nResponse Body:")
    print(json.dumps(response.json(), indent=2))
    
except Exception as e:
    print(f"Error: {e}")
    import traceback
    traceback.print_exc()
