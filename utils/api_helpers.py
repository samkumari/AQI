import requests
from typing import Dict, Any, Optional
import time
from functools import wraps

def retry_on_failure(max_retries: int = 3, delay: float = 1.0):
    """Decorator to retry API calls on failure"""
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            last_exception = None
            
            for attempt in range(max_retries):
                try:
                    return func(*args, **kwargs)
                except Exception as e:
                    last_exception = e
                    if attempt < max_retries - 1:
                        print(f"Attempt {attempt + 1} failed: {e}. Retrying in {delay} seconds...")
                        time.sleep(delay)
                    else:
                        print(f"All {max_retries} attempts failed.")
            
            raise last_exception
        return wrapper
    return decorator

def validate_coordinates(lat: float, lon: float) -> bool:
    """Validate latitude and longitude coordinates"""
    return -90 <= lat <= 90 and -180 <= lon <= 180

def format_api_response(data: Dict[Any, Any], status_code: int = 200) -> Dict[str, Any]:
    """Format API response with consistent structure"""
    return {
        "status": "success" if status_code < 400 else "error",
        "status_code": status_code,
        "data": data,
        "timestamp": time.time()
    }

def handle_api_error(error: Exception) -> Dict[str, Any]:
    """Handle API errors with consistent error response"""
    return {
        "status": "error",
        "error_type": type(error).__name__,
        "message": str(error),
        "timestamp": time.time()
    }
