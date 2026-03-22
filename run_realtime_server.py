#!/usr/bin/env python3
"""
Script to run the real-time WebSocket server
"""
import asyncio
import os
import sys
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Add project root to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from services.realtime_processor import realtime_processor, start_websocket_server

async def main():
    print("Starting Real-time Air Quality Processing Server...")
    
    # Start data collection thread
    realtime_processor.start_data_collection_thread()
    
    # Start WebSocket server
    server = await start_websocket_server(host='0.0.0.0', port=8765)
    
    print("Real-time server started!")
    print("WebSocket server: ws://localhost:8765")
    print("Press Ctrl+C to stop")
    
    try:
        await server.wait_closed()
    except KeyboardInterrupt:
        print("\nShutting down real-time server...")
        realtime_processor.stop_processing()
        server.close()
        await server.wait_closed()

if __name__ == "__main__":
    asyncio.run(main())
