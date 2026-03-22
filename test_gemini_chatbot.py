import os
from dotenv import load_dotenv
import requests

load_dotenv()

api_key = os.getenv('GOOGLE_AI_API_KEY')
print(f"API Key found: {api_key[:10]}..." if api_key else "No API key found")

# Test the Gemini API
url = f"https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key={api_key}"

payload = {
    "contents": [{
        "parts": [{
            "text": "Say hello in one sentence."
        }]
    }]
}

headers = {
    'Content-Type': 'application/json'
}

try:
    print(f"\nTesting Gemini API...")
    response = requests.post(url, json=payload, headers=headers, timeout=30)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.text[:500]}")
    
    if response.status_code == 200:
        data = response.json()
        if 'candidates' in data:
            print(f"\n✓ Success! Response: {data['candidates'][0]['content']['parts'][0]['text']}")
        else:
            print(f"\n✗ Unexpected response format: {data}")
    else:
        print(f"\n✗ Error: {response.status_code}")
        print(f"Response: {response.text}")
        
except Exception as e:
    print(f"\n✗ Exception: {e}")
