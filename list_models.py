import os
import requests
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv('GOOGLE_AI_API_KEY')
print(f"API Key: {api_key[:20]}...")

# Try to list available models
url = f"https://generativelanguage.googleapis.com/v1/models?key={api_key}"

try:
    print("\nListing available models...")
    response = requests.get(url, timeout=30)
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
