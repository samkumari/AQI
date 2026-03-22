import asyncio
import websockets
import json
import threading
import time
from datetime import datetime, timedelta
from typing import Dict, List, Set
from queue import Queue
import logging

from config.database import db_config
from services.openweather_service import openweather_service
from services.health_risk_service import health_risk_service
from ml_models.ensemble_forecaster import EnsembleForecaster

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class RealTimeProcessor:
    def __init__(self):
        self.connected_clients: Set[websockets.WebSocketServerProtocol] = set()
        self.data_queue = Queue()
        self.ensemble_forecaster = EnsembleForecaster()
        self.locations = ["New York", "Los Angeles", "Chicago"]
        self.processing_active = False
        
    async def register_client(self, websocket):
        """Register a new WebSocket client"""
        self.connected_clients.add(websocket)
        logger.info(f"Client connected. Total clients: {len(self.connected_clients)}")
        
        # Send initial data to new client
        await self.send_initial_data(websocket)
    
    async def unregister_client(self, websocket):
        """Unregister a WebSocket client"""
        self.connected_clients.discard(websocket)
        logger.info(f"Client disconnected. Total clients: {len(self.connected_clients)}")
    
    async def send_initial_data(self, websocket):
        """Send initial data to a newly connected client"""
        try:
            for location in self.locations:
                # Get current data
                current_data = await self.get_current_data(location)
                if current_data:
                    message = {
                        "type": "initial_data",
                        "location": location,
                        "data": current_data,
                        "timestamp": datetime.now().isoformat()
                    }
                    await websocket.send(json.dumps(message))
        except Exception as e:
            logger.error(f"Error sending initial data: {e}")
    
    async def broadcast_update(self, message: Dict):
        """Broadcast update to all connected clients"""
        if not self.connected_clients:
            return
        
        message_json = json.dumps(message)
        disconnected_clients = set()
        
        for client in self.connected_clients:
            try:
                await client.send(message_json)
            except websockets.exceptions.ConnectionClosed:
                disconnected_clients.add(client)
            except Exception as e:
                logger.error(f"Error broadcasting to client: {e}")
                disconnected_clients.add(client)
        
        # Remove disconnected clients
        for client in disconnected_clients:
            self.connected_clients.discard(client)
    
    async def get_current_data(self, location: str) -> Dict:
        """Get current air quality data for a location"""
        try:
            db = db_config.connect()
            measurements_collection = db['air_quality_measurements']
            
            # Get latest measurement
            latest_measurement = measurements_collection.find_one(
                {"location": location},
                sort=[("timestamp", -1)]
            )
            
            if not latest_measurement:
                return {}
            
            # Get health assessment
            pollutant_levels = {
                'pm25': latest_measurement['pm25'],
                'pm10': latest_measurement['pm10'],
                'no2': latest_measurement['no2'],
                'so2': latest_measurement['so2'],
                'co': latest_measurement['co'],
                'o3': latest_measurement['o3']
            }
            
            health_assessment = health_risk_service.get_detailed_health_assessment(
                location, latest_measurement['aqi'], pollutant_levels
            )
            
            return {
                "location": location,
                "timestamp": latest_measurement['timestamp'].isoformat(),
                "air_quality": {
                    "aqi": latest_measurement['aqi'],
                    "pm25": latest_measurement['pm25'],
                    "pm10": latest_measurement['pm10'],
                    "no2": latest_measurement['no2'],
                    "so2": latest_measurement['so2'],
                    "co": latest_measurement['co'],
                    "o3": latest_measurement['o3']
                },
                "weather": {
                    "temperature": latest_measurement.get('temperature', 0),
                    "humidity": latest_measurement.get('humidity', 0),
                    "wind_speed": latest_measurement.get('wind_speed', 0),
                    "pressure": latest_measurement.get('pressure', 0)
                },
                "health_assessment": health_assessment
            }
            
        except Exception as e:
            logger.error(f"Error getting current data for {location}: {e}")
            return {}
    
    async def process_new_measurement(self, location: str, measurement_data: Dict):
        """Process new measurement and broadcast updates"""
        try:
            # Calculate trends
            trends = await self.calculate_trends(location)
            
            # Generate alerts if needed
            alerts = await self.check_for_alerts(location, measurement_data)
            
            # Prepare update message
            update_message = {
                "type": "data_update",
                "location": location,
                "data": measurement_data,
                "trends": trends,
                "alerts": alerts,
                "timestamp": datetime.now().isoformat()
            }
            
            # Broadcast to all clients
            await self.broadcast_update(update_message)
            
            logger.info(f"Broadcasted update for {location} to {len(self.connected_clients)} clients")
            
        except Exception as e:
            logger.error(f"Error processing measurement for {location}: {e}")
    
    async def calculate_trends(self, location: str) -> Dict:
        """Calculate air quality trends"""
        try:
            db = db_config.connect()
            measurements_collection = db['air_quality_measurements']
            
            # Get last 24 hours of data
            end_time = datetime.now()
            start_time = end_time - timedelta(hours=24)
            
            cursor = measurements_collection.find({
                "location": location,
                "timestamp": {"$gte": start_time, "$lte": end_time}
            }).sort("timestamp", 1)
            
            measurements = list(cursor)
            
            if len(measurements) < 2:
                return {"trend": "insufficient_data"}
            
            # Calculate hourly averages
            hourly_data = {}
            for measurement in measurements:
                hour_key = measurement['timestamp'].replace(minute=0, second=0, microsecond=0)
                if hour_key not in hourly_data:
                    hourly_data[hour_key] = []
                hourly_data[hour_key].append(measurement['aqi'])
            
            hourly_averages = []
            for hour, aqi_values in sorted(hourly_data.items()):
                hourly_averages.append(sum(aqi_values) / len(aqi_values))
            
            if len(hourly_averages) < 2:
                return {"trend": "insufficient_data"}
            
            # Calculate trend
            recent_avg = sum(hourly_averages[-3:]) / len(hourly_averages[-3:])
            earlier_avg = sum(hourly_averages[:3]) / len(hourly_averages[:3])
            
            trend_direction = "improving" if recent_avg < earlier_avg else "worsening"
            trend_magnitude = abs(recent_avg - earlier_avg)
            
            return {
                "trend": trend_direction,
                "magnitude": round(trend_magnitude, 1),
                "current_avg": round(recent_avg, 1),
                "previous_avg": round(earlier_avg, 1)
            }
            
        except Exception as e:
            logger.error(f"Error calculating trends for {location}: {e}")
            return {"trend": "error"}
    
    async def check_for_alerts(self, location: str, measurement_data: Dict) -> List[Dict]:
        """Check for health alerts based on current conditions"""
        try:
            alerts = []
            current_aqi = measurement_data.get('air_quality', {}).get('aqi', 0)
            
            # Immediate health alerts
            if current_aqi > 200:
                alerts.append({
                    "type": "health_alert",
                    "severity": "high",
                    "title": "Very Unhealthy Air Quality",
                    "message": f"AQI is {current_aqi}. Everyone should avoid outdoor activities.",
                    "timestamp": datetime.now().isoformat()
                })
            elif current_aqi > 150:
                alerts.append({
                    "type": "health_alert",
                    "severity": "medium",
                    "title": "Unhealthy Air Quality",
                    "message": f"AQI is {current_aqi}. Sensitive groups should avoid outdoor activities.",
                    "timestamp": datetime.now().isoformat()
                })
            
            # Rapid deterioration alert
            trends = await self.calculate_trends(location)
            if trends.get('trend') == 'worsening' and trends.get('magnitude', 0) > 20:
                alerts.append({
                    "type": "trend_alert",
                    "severity": "medium",
                    "title": "Rapidly Worsening Air Quality",
                    "message": f"Air quality has worsened by {trends['magnitude']} AQI points in the last few hours.",
                    "timestamp": datetime.now().isoformat()
                })
            
            return alerts
            
        except Exception as e:
            logger.error(f"Error checking alerts for {location}: {e}")
            return []
    
    def start_data_collection_thread(self):
        """Start background thread for data collection"""
        def collect_data():
            while self.processing_active:
                try:
                    for location in self.locations:
                        # Get location coordinates
                        db = db_config.connect()
                        locations_collection = db['locations']
                        location_doc = locations_collection.find_one({"city_name": location})
                        
                        if location_doc:
                            coords = location_doc['coordinates']
                            
                            # Fetch new data
                            measurement = openweather_service.get_current_air_quality(
                                coords['lat'], coords['lon'], location
                            )
                            
                            if measurement:
                                # Store measurement
                                openweather_service.store_measurement(measurement)
                                
                                # Get formatted data
                                current_data = asyncio.run(self.get_current_data(location))
                                
                                if current_data:
                                    # Process and broadcast
                                    asyncio.run(self.process_new_measurement(location, current_data))
                    
                    # Wait before next collection
                    time.sleep(300)  # 5 minutes
                    
                except Exception as e:
                    logger.error(f"Error in data collection thread: {e}")
                    time.sleep(60)  # Wait 1 minute before retrying
        
        self.processing_active = True
        thread = threading.Thread(target=collect_data, daemon=True)
        thread.start()
        logger.info("Started data collection thread")
    
    def stop_processing(self):
        """Stop real-time processing"""
        self.processing_active = False
        logger.info("Stopped real-time processing")
    
    async def handle_client_message(self, websocket, message: str):
        """Handle incoming message from client"""
        try:
            data = json.loads(message)
            message_type = data.get('type')
            
            if message_type == 'subscribe_location':
                location = data.get('location')
                if location in self.locations:
                    # Send current data for requested location
                    current_data = await self.get_current_data(location)
                    if current_data:
                        response = {
                            "type": "location_data",
                            "location": location,
                            "data": current_data,
                            "timestamp": datetime.now().isoformat()
                        }
                        await websocket.send(json.dumps(response))
            
            elif message_type == 'request_forecast':
                location = data.get('location')
                hours = data.get('hours', 24)
                
                if location in self.locations:
                    # Generate forecast
                    forecast_data = await self.generate_realtime_forecast(location, hours)
                    response = {
                        "type": "forecast_data",
                        "location": location,
                        "data": forecast_data,
                        "timestamp": datetime.now().isoformat()
                    }
                    await websocket.send(json.dumps(response))
                    
        except Exception as e:
            logger.error(f"Error handling client message: {e}")
    
    async def generate_realtime_forecast(self, location: str, hours: int) -> Dict:
        """Generate real-time forecast"""
        try:
            db = db_config.connect()
            measurements_collection = db['air_quality_measurements']
            
            # Get recent data for forecasting
            end_date = datetime.now()
            start_date = end_date - timedelta(days=7)
            
            cursor = measurements_collection.find({
                "location": location,
                "timestamp": {"$gte": start_date, "$lte": end_date}
            }).sort("timestamp", 1)
            
            historical_aqi = [doc['aqi'] for doc in cursor]
            
            if len(historical_aqi) < 24:
                return {"error": "Insufficient data for forecasting"}
            
            # Generate forecast
            forecast_results = self.ensemble_forecaster.predict_air_quality(historical_aqi, hours)
            
            return forecast_results
            
        except Exception as e:
            logger.error(f"Error generating forecast for {location}: {e}")
            return {"error": str(e)}

# Global processor instance
realtime_processor = RealTimeProcessor()

async def websocket_handler(websocket, path):
    """WebSocket connection handler"""
    await realtime_processor.register_client(websocket)
    try:
        async for message in websocket:
            await realtime_processor.handle_client_message(websocket, message)
    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        await realtime_processor.unregister_client(websocket)

def start_websocket_server(host='localhost', port=8765):
    """Start WebSocket server"""
    logger.info(f"Starting WebSocket server on {host}:{port}")
    return websockets.serve(websocket_handler, host, port)

if __name__ == "__main__":
    # Start real-time processing
    realtime_processor.start_data_collection_thread()
    
    # Start WebSocket server
    start_server = start_websocket_server()
    
    # Run event loop
    asyncio.get_event_loop().run_until_complete(start_server)
    asyncio.get_event_loop().run_forever()
