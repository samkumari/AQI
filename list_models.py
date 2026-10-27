import os
import requests
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv('GOOGLE_AI_API_KEY')
if not api_key:
    raise RuntimeError("GOOGLE_AI_API_KEY not found in environment variables")

# Try to list available models
url = "https://generativelanguage.googleapis.com/v1beta/models"

try:
    print("\nListing available models...")
    response = requests.get(url, headers={'x-goog-api-key': api_key}, timeout=30)
    print(f"Status Code: {response.status_code}")
    
    if response.status_code == 200:
        data = response.json()
        print("\nAvailable models:")
        if 'models' in data:
            for model in data['models']:
                print(f"  - {model.get('name', 'Unknown')}")
                if 'supportedGenerationMethods' in model:
                    print(f"    Methods: {model['supportedGenerationMethods']}")
        else:
            print("No models found in response")
    else:
        print(f"Error: {response.text[:500]}")
        
except Exception as e:
    print(f"Exception: {e}")
