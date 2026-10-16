#!/usr/bin/env python3
"""Run continuous Open-Meteo collection for CPCB-method Indian AQI estimates."""
import os
import sys
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Add project root to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from services.data_collector import data_collector

if __name__ == "__main__":
    print("Starting Air Quality Data Collection Service...")
    print("Press Ctrl+C to stop")
    
    try:
        # Collect initial historical data
        print("Collecting initial historical data...")
        data_collector.collect_historical_data(days=7)
        
        # Start continuous collection
        print("Starting continuous data collection...")
        data_collector.start_scheduled_collection()
        
    except KeyboardInterrupt:
        print("\nData collection stopped by user")
    except Exception as e:
        print(f"Error in data collection: {e}")
