import os
from dotenv import load_dotenv
import requests

load_dotenv()

api_key = os.getenv('GOOGLE_AI_API_KEY')
if not api_key:
    raise RuntimeError("GOOGLE_AI_API_KEY not found in environment variables")

# Test the Gemini API
url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent"

payload = {
    "contents": [{
        "parts": [{
            "text": "Say hello in one sentence."
        }]
    }]
}

headers = {
    'Content-Type': 'application/json',
    'x-goog-api-key': api_key,
}

try:
    print(f"\nTesting Gemini API...")
    response = requests.post(url, json=payload, headers=headers, timeout=30)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.text[:500]}")
    
    if response.status_code == 200:
        data = response.json()
        if 'candidates' in data:
            print(f"\nSuccess! Response: {data['candidates'][0]['content']['parts'][0]['text']}")
        else:
            print(f"\nUnexpected response format: {data}")
    else:
        print(f"\nError: {response.status_code}")
        print(f"Response: {response.text}")
        
except Exception as e:
    print(f"\nException: {e}")
