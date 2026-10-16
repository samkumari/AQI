from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime, timedelta
import os
import sys
import traceback
import requests
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Add project root to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from config.database import db_config
# Lazy-load EnsembleForecaster to avoid importing heavy ML deps at startup
# (TensorFlow imports can be slow and cause startup issues). Use
# `get_ensemble_forecaster()` to obtain the instance when needed.

_ensemble_forecaster_instance = None

def get_ensemble_forecaster():
    """Return a singleton EnsembleForecaster instance, initializing on first use."""
    global _ensemble_forecaster_instance
    if _ensemble_forecaster_instance is None:
        try:
            from ml_models.ensemble_forecaster import EnsembleForecaster as _EF
            _ensemble_forecaster_instance = _EF()
        except Exception:
            _ensemble_forecaster_instance = None
    return _ensemble_forecaster_instance
from models.air_quality_models import assess_health_risk
from utils.api_helpers import format_api_response, handle_api_error, validate_coordinates
from services.health_risk_service import health_risk_service

app = Flask(__name__)
CORS(app)

# ML forecaster will be initialized lazily via `get_ensemble_forecaster()`

# Location name mapping to handle variations
LOCATION_NAME_MAP = {
    "new delhi": "Delhi",
    "delhi": "Delhi",
    "mumbai": "Mumbai",
    "bombay": "Mumbai",
    "bangalore": "Bangalore",
    "bengaluru": "Bangalore",
    "chennai": "Chennai",
    "madras": "Chennai",
    "kolkata": "Kolkata",
    "calcutta": "Kolkata",
    "hyderabad": "Hyderabad",
    "pune": "Pune",
    "poona": "Pune"
}

def normalize_location_name(location):
    """Normalize location name to match database entries"""
    # Try exact match first
    normalized = LOCATION_NAME_MAP.get(location.lower())
    if normalized:
        return normalized
    # Return original if no mapping found
    return location


def measurement_query(location, start_date=None, end_date=None):
    """Limit API reads to CPCB-method Open-Meteo model estimates."""
    query = {
        "location": location,
        "data_source": "Open-Meteo CAMS model estimate",
    }
    if start_date is not None and end_date is not None:
        query["timestamp"] = {"$gte": start_date, "$lte": end_date}
    else:
        query["timestamp"] = {"$lte": datetime.utcnow()}
    return query


@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return format_api_response({"status": "healthy", "timestamp": datetime.now().isoformat()})

@app.route('/api/locations', methods=['GET'])
def get_locations():
    """Get all monitored locations"""
    try:
        db = db_config.connect()
        locations_collection = db['locations']
        locations = list(locations_collection.find({}, {'_id': 0}))
        
        return format_api_response(locations)
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/current-air-quality/<location>', methods=['GET'])
def get_current_air_quality(location):
    """Fetch current modeled concentrations and a CPCB-method AQI estimate."""
    try:
        lat = request.args.get('lat', type=float)
        lon = request.args.get('lon', type=float)
        coords = None
        source_location = location
        if (lat is None) != (lon is None):
            return jsonify(handle_api_error(ValueError("Both latitude and longitude are required"))), 400

        db = db_config.connect()
        if lat is not None and lon is not None:
            if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                return jsonify(handle_api_error(ValueError("Latitude or longitude is outside the valid range"))), 400
            coords = {'lat': lat, 'lon': lon}
            source_location = location
        else:
            normalized_location = normalize_location_name(location)
            locations_collection = db['locations']
            location_doc = locations_collection.find_one({"city_name": normalized_location})
            if not location_doc:
                location_doc = locations_collection.find_one({"city_name": location})
            if not location_doc and "," in location:
                # if value comes from reverse geocode like 'Hyderabad, India', use first token
                first_part = location.split(",")[0].strip()
                location_doc = locations_collection.find_one({"city_name": first_part})

            if location_doc:
                coords = location_doc['coordinates']
                source_location = location_doc['city_name']

        if not coords:
            return jsonify(handle_api_error(ValueError(f"Location '{location}' not found and no valid coordinates provided"))), 404

        from services.openmeteo_service import fetch_openmeteo_realtime, store_measurements
        measurement = fetch_openmeteo_realtime({
            'name': source_location,
            'lat': coords['lat'],
            'lon': coords['lon'],
        })
        if not measurement:
            return jsonify(handle_api_error(ValueError("No current CPCB-method AQI estimate is available from Open-Meteo"))), 503

        store_measurements([measurement])
        health_assessment = assess_health_risk(measurement['aqi'])
        response_data = {
            "location": measurement['location'],
            "timestamp": measurement['timestamp'].isoformat(),
            "data_source": measurement['data_source'],
            "aqi_standard": "CPCB India AQI calculation method (modeled estimate; not CPCB station data)",
            "data_quality": "model_estimate",
            "air_quality": {
                "aqi": measurement['aqi'],
                "pm25": measurement['pm25'],
                "pm10": measurement['pm10'],
                "no2": measurement['no2'],
                "so2": measurement['so2'],
                "co": measurement['co'],
                "o3": measurement['o3']
            },
            "weather": {
                "temperature": measurement['temperature'],
                "humidity": measurement['humidity'],
                "wind_speed": measurement['wind_speed'],
                "wind_direction": measurement['wind_direction'],
                "pressure": measurement['pressure']
            },
            "health_assessment": {
                "risk_level": health_assessment.risk_level,
                "recommendations": health_assessment.health_recommendations,
                "sensitive_groups_warning": health_assessment.sensitive_groups_warning,
                "outdoor_activity_recommendation": health_assessment.outdoor_activity_recommendation
            }
        }
        return format_api_response(response_data)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/historical-data/<location>', methods=['GET'])
def get_historical_data(location):
    """Get historical air quality data for a location"""
    try:
        # Normalize location name to match database
        location = normalize_location_name(location)
        
        # Get query parameters
        days = request.args.get('days', 7, type=int)
        days = min(days, 30)  # Limit to 30 days
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Calculate date range
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=days)
        
        # Query historical data
        cursor = measurements_collection.find(
            measurement_query(location, start_date, end_date)
        ).sort("timestamp", 1)
        
        historical_data = []
        for doc in cursor:
            historical_data.append({
                "timestamp": doc['timestamp'].isoformat(),
                "aqi": doc['aqi'],
                "pm25": doc['pm25'],
                "pm10": doc['pm10'],
                "no2": doc['no2'],
                "so2": doc['so2'],
                "co": doc['co'],
                "o3": doc['o3'],
                "temperature": doc.get('temperature', 0),
                "humidity": doc.get('humidity', 0)
            })
        
        response_data = {
            "location": location,
            "period": f"{days} days",
            "data_points": len(historical_data),
            "data": historical_data
        }
        
        return format_api_response(response_data)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/forecast/<location>', methods=['GET'])
def get_air_quality_forecast(location):
    """Get up to 72 hours of CPCB-method estimates from the Open-Meteo forecast."""
    try:
        lat = request.args.get('lat', type=float)
        lon = request.args.get('lon', type=float)
        if (lat is None) != (lon is None):
            return jsonify(handle_api_error(ValueError("Both latitude and longitude are required"))), 400

        hours = request.args.get('hours', 72, type=int)
        if not 1 <= hours <= 72:
            return jsonify(handle_api_error(ValueError("hours must be between 1 and 72"))), 400

        if lat is not None:
            if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                return jsonify(handle_api_error(ValueError("Latitude or longitude is outside the valid range"))), 400
            city = {"name": location, "lat": lat, "lon": lon}
        else:
            location = normalize_location_name(location)
            db = db_config.connect()
            location_doc = db['locations'].find_one({"city_name": location})
            if not location_doc:
                return jsonify(handle_api_error(ValueError(f"Location '{location}' was not found"))), 404
            coords = location_doc['coordinates']
            city = {"name": location_doc['city_name'], "lat": coords['lat'], "lon": coords['lon']}

        from services.openmeteo_service import fetch_openmeteo_forecast
        forecast_measurements = fetch_openmeteo_forecast(city, hours)
        if not forecast_measurements:
            return jsonify(handle_api_error(ValueError("No CPCB-method forecast estimates are currently available"))), 503

        forecasts = []
        for measurement in forecast_measurements:
            assessment = assess_health_risk(measurement['aqi'])
            forecasts.append({
                "timestamp": measurement["timestamp"].isoformat() + "Z",
                "predicted_aqi": measurement["aqi"],
                "confidence_score": None,
                "pollutants": {
                    "pm25": measurement["pm25"],
                    "pm10": measurement["pm10"],
                    "no2": measurement["no2"],
                    "so2": measurement["so2"],
                    "co": measurement["co"],
                    "o3": measurement["o3"],
                },
                "health_assessment": {
                    "risk_level": assessment.risk_level,
                    "recommendations": assessment.health_recommendations,
                    "sensitive_groups_warning": assessment.sensitive_groups_warning,
                    "outdoor_activity_recommendation": assessment.outdoor_activity_recommendation,
                },
            })

        response_data = {
            "location": city["name"],
            "model_type": "Open-Meteo CAMS forecast",
            "forecast_horizon": "{} hours".format(hours),
            "data_source": "Open-Meteo CAMS model estimate",
            "aqi_standard": "CPCB India AQI calculation method (estimated; not CPCB station data)",
            "data_quality": "model_estimate",
            "confidence_score": None,
            "confidence_note": "Open-Meteo does not provide a calibrated confidence score.",
            "forecasts": forecasts,
        }
        
        return format_api_response(response_data)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/health-risk/<location>', methods=['GET'])
def get_health_risk_assessment(location):
    """Get current health risk assessment for a location"""
    try:
        # Normalize location name to match database
        location = normalize_location_name(location)
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get latest measurement
        latest_measurement = measurements_collection.find_one(
            measurement_query(location),
            sort=[("timestamp", -1)]
        )
        
        if not latest_measurement:
            return jsonify(handle_api_error(ValueError(f"No data found for location '{location}'"))), 404
        
        # Assess health risk
        health_assessment = assess_health_risk(latest_measurement['aqi'])
        
        response_data = {
            "location": location,
            "timestamp": latest_measurement['timestamp'].isoformat(),
            "current_aqi": latest_measurement['aqi'],
            "risk_level": health_assessment.risk_level,
            "health_recommendations": health_assessment.health_recommendations,
            "sensitive_groups_warning": health_assessment.sensitive_groups_warning,
            "outdoor_activity_recommendation": health_assessment.outdoor_activity_recommendation,
            "pollutant_levels": {
                "pm25": latest_measurement['pm25'],
                "pm10": latest_measurement['pm10'],
                "no2": latest_measurement['no2'],
                "so2": latest_measurement['so2'],
                "co": latest_measurement['co'],
                "o3": latest_measurement['o3']
            }
        }
        
        return format_api_response(response_data)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/analytics/<location>', methods=['GET'])
def get_analytics(location):
    """Get analytics and trends for a location"""
    try:
        # Normalize location name to match database
        location = normalize_location_name(location)
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get data for the last 30 days
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=30)
        
        cursor = measurements_collection.find(
            measurement_query(location, start_date, end_date)
        ).sort("timestamp", 1)
        
        measurements = list(cursor)
        
        if not measurements:
            return jsonify(handle_api_error(ValueError(f"No data found for location '{location}'"))), 404
        
        # Calculate analytics
        aqi_values = [m['aqi'] for m in measurements]
        pm25_values = [m['pm25'] for m in measurements]
        
        analytics = {
            "location": location,
            "period": "30 days",
            "total_measurements": len(measurements),
            "aqi_statistics": {
                "average": sum(aqi_values) / len(aqi_values),
                "minimum": min(aqi_values),
                "maximum": max(aqi_values),
                "current": aqi_values[-1] if aqi_values else 0
            },
            "pm25_statistics": {
                "average": sum(pm25_values) / len(pm25_values),
                "minimum": min(pm25_values),
                "maximum": max(pm25_values),
                "current": pm25_values[-1] if pm25_values else 0
            },
            "air_quality_distribution": {
                "good": len([aqi for aqi in aqi_values if aqi <= 50]),
                "satisfactory": len([aqi for aqi in aqi_values if 51 <= aqi <= 100]),
                "moderate": len([aqi for aqi in aqi_values if 101 <= aqi <= 200]),
                "poor": len([aqi for aqi in aqi_values if 201 <= aqi <= 300]),
                "very_poor": len([aqi for aqi in aqi_values if 301 <= aqi <= 400]),
                "severe": len([aqi for aqi in aqi_values if aqi > 400])
            },
            "trend": "improving" if len(aqi_values) > 1 and aqi_values[-1] < aqi_values[0] else "worsening"
        }
        
        return format_api_response(analytics)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/model-performance', methods=['GET'])
def get_model_performance():
    """Get model performance metrics"""
    try:
        location = normalize_location_name(request.args.get('location', 'Delhi'))
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get historical data
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=14)  # 2 weeks of data
        
        cursor = measurements_collection.find(
            measurement_query(location, start_date, end_date)
        ).sort("timestamp", 1)
        
        historical_aqi = [doc['aqi'] for doc in cursor]
        
        if len(historical_aqi) < 72:  # Need at least 3 days of data
            return jsonify(handle_api_error(ValueError("Insufficient data for performance evaluation"))), 400
        
        # Evaluate model performance
        ef = get_ensemble_forecaster()
        if ef is None:
            return jsonify(handle_api_error(ValueError("ML forecaster not available"))), 500
        performance_results = ef.evaluate_model_performance(historical_aqi, test_size=24)
        
        if 'error' in performance_results:
            return jsonify(handle_api_error(ValueError(performance_results['error']))), 500
        
        return format_api_response(performance_results)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/health-risk-detailed/<location>', methods=['GET'])
def get_detailed_health_risk(location):
    """Get detailed health risk assessment with pollutant breakdown"""
    try:
        # Normalize location name to match database
        location = normalize_location_name(location)
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get latest measurement
        latest_measurement = measurements_collection.find_one(
            measurement_query(location),
            sort=[("timestamp", -1)]
        )
        
        if not latest_measurement:
            return jsonify(handle_api_error(ValueError(f"No data found for location '{location}'"))), 404
        
        # Prepare pollutant levels
        pollutant_levels = {
            'pm25': latest_measurement['pm25'],
            'pm10': latest_measurement['pm10'],
            'no2': latest_measurement['no2'],
            'so2': latest_measurement['so2'],
            'co': latest_measurement['co'],
            'o3': latest_measurement['o3']
        }
        
        # Get detailed health assessment
        detailed_assessment = health_risk_service.get_detailed_health_assessment(
            location, latest_measurement['aqi'], pollutant_levels
        )
        
        return format_api_response(detailed_assessment)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/health-trends/<location>', methods=['GET'])
def get_health_trends(location):
    """Get health risk trends over time"""
    try:
        # Normalize location name to match database
        location = normalize_location_name(location)
        
        days = request.args.get('days', 30, type=int)
        days = min(days, 90)  # Limit to 90 days
        
        trends = health_risk_service.get_historical_health_trends(location, days)
        
        if 'error' in trends:
            return jsonify(handle_api_error(ValueError(trends['error']))), 500
        
        return format_api_response(trends)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/health-alerts/<location>', methods=['GET'])
def get_health_alerts(location):
    """Get current health alerts for a location"""
    try:
        # Normalize location name to match database
        location = normalize_location_name(location)
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get current AQI
        latest_measurement = measurements_collection.find_one(
            measurement_query(location),
            sort=[("timestamp", -1)]
        )
        
        if not latest_measurement:
            return jsonify(handle_api_error(ValueError(f"No data found for location '{location}'"))), 404
        
        # Generate alerts
        alerts = health_risk_service.generate_health_alert(
            location, latest_measurement['aqi'], []
        )
        
        return format_api_response(alerts or {'alerts': []})
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

# ============================================================================
# GEMINI AI CHATBOT ENDPOINTS
# ============================================================================

@app.route('/api/chatbot/message', methods=['POST'])
def chatbot_message():
    """Send a message to the chatbot and get a response"""
    try:
        from services.gemini_chatbot_service import gemini_chatbot_service
        
        data = request.json
        session_id = data.get('session_id', 'default')
        message = data.get('message', '')
        aqi = data.get('aqi')
        location = data.get('location')
        pollutants = data.get('pollutants')
        
        if not message:
            return jsonify(handle_api_error(ValueError("Message is required"))), 400
        
        result = gemini_chatbot_service.send_message(
            session_id=session_id,
            message=message,
            aqi=aqi,
            location=location,
            pollutants=pollutants
        )
        
        return format_api_response(result)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/chatbot/suggestions/<location>', methods=['GET'])
def chatbot_suggestions(location):
    """Get AI-generated health suggestions for a location"""
    try:
        from services.gemini_chatbot_service import gemini_chatbot_service
        
        # Normalize location name
        location = normalize_location_name(location)
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get latest measurement
        latest_measurement = measurements_collection.find_one(
            measurement_query(location),
            sort=[("timestamp", -1)]
        )
        
        if not latest_measurement:
            return jsonify(handle_api_error(ValueError(f"No data found for location '{location}'"))), 404
        
        pollutants = {
            'pm25': latest_measurement['pm25'],
            'pm10': latest_measurement['pm10'],
            'no2': latest_measurement['no2'],
            'so2': latest_measurement['so2'],
            'co': latest_measurement['co'],
            'o3': latest_measurement['o3']
        }
        
        result = gemini_chatbot_service.get_health_suggestions(
            aqi=latest_measurement['aqi'],
            location=location,
            pollutants=pollutants
        )
        
        return format_api_response(result)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/chatbot/analyze/<location>', methods=['GET'])
def chatbot_analyze(location):
    """Get detailed AI analysis of AQI for a location"""
    try:
        from services.gemini_chatbot_service import gemini_chatbot_service
        
        # Normalize location name
        location = normalize_location_name(location)
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get latest measurement
        latest_measurement = measurements_collection.find_one(
            measurement_query(location),
            sort=[("timestamp", -1)]
        )
        
        if not latest_measurement:
            return jsonify(handle_api_error(ValueError(f"No data found for location '{location}'"))), 404
        
        pollutants = {
            'pm25': latest_measurement['pm25'],
            'pm10': latest_measurement['pm10'],
            'no2': latest_measurement['no2'],
            'so2': latest_measurement['so2'],
            'co': latest_measurement['co'],
            'o3': latest_measurement['o3']
        }
        
        result = gemini_chatbot_service.analyze_aqi_for_location(
            aqi=latest_measurement['aqi'],
            location=location,
            pollutants=pollutants
        )
        
        return format_api_response(result)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/chatbot/history/<session_id>', methods=['GET'])
def chatbot_history(session_id):
    """Get chat history for a session"""
    try:
        from services.gemini_chatbot_service import gemini_chatbot_service
        
        result = gemini_chatbot_service.get_chat_history(session_id)
        return format_api_response(result)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

# ============================================================================
# GEOCODING ENDPOINTS
# ============================================================================

@app.route('/api/geocode/reverse', methods=['GET'])
def reverse_geocode():
    """Convert coordinates to location name"""
    try:
        from services.geocoding_service import geocoding_service
        
        lat = request.args.get('lat', type=float)
        lon = request.args.get('lon', type=float)
        
        if lat is None or lon is None:
            return jsonify(handle_api_error(ValueError("Latitude and longitude are required"))), 400
        
        if not geocoding_service.validate_coordinates(lat, lon):
            return jsonify(handle_api_error(ValueError("Invalid coordinates"))), 400
        
        result = geocoding_service.reverse_geocode(lat, lon)
        
        if result:
            return format_api_response(result)
        else:
            return jsonify(handle_api_error(ValueError("Location not found"))), 404
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/geocode/forward', methods=['GET'])
def forward_geocode():
    """Convert address to coordinates"""
    try:
        from services.geocoding_service import geocoding_service
        
        address = request.args.get('address', '')
        
        if not address:
            return jsonify(handle_api_error(ValueError("Address is required"))), 400
        
        result = geocoding_service.forward_geocode(address)
        
        if result:
            return format_api_response(result)
        else:
            return jsonify(handle_api_error(ValueError("Location not found"))), 404
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/geocode/nearby', methods=['GET'])
def get_nearby_cities():
    """Get nearby cities"""
    try:
        from services.geocoding_service import geocoding_service
        
        lat = request.args.get('lat', type=float)
        lon = request.args.get('lon', type=float)
        radius = request.args.get('radius', 100, type=int)
        
        if lat is None or lon is None:
            return jsonify(handle_api_error(ValueError("Latitude and longitude are required"))), 400
        
        result = geocoding_service.get_nearby_cities(lat, lon, radius)
        
        return format_api_response({'nearby_cities': result})
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

# ============================================================================
# REAL-TIME DATA COLLECTION ENDPOINTS
# ============================================================================

@app.route('/api/realtime/collect', methods=['POST'])
def collect_realtime_data():
    """Manually trigger real-time data collection for all cities"""
    try:
        from services.realtime_collector_service import realtime_collector_service
        
        result = realtime_collector_service.collect_all_cities()
        return format_api_response(result)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/realtime/status', methods=['GET'])
def realtime_status():
    """Get real-time collector service status"""
    try:
        from services.realtime_collector_service import realtime_collector_service
        
        result = realtime_collector_service.get_status()
        return format_api_response(result)
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/realtime/current/<location>', methods=['GET'])
def get_realtime_current(location):
    """Fetch the current Open-Meteo rolling CPCB-method estimate for a monitored city."""
    try:
        from services.openmeteo_service import CITIES, fetch_openmeteo_realtime, store_measurements

        location = normalize_location_name(location)
        city = next((item for item in CITIES if item['name'].lower() == location.lower()), None)
        if not city:
            return jsonify(handle_api_error(ValueError(f"Location '{location}' not found"))), 404

        measurement = fetch_openmeteo_realtime(city)
        if measurement:
            store_measurements([measurement])
            health_assessment = assess_health_risk(measurement['aqi'])
            return format_api_response({
                'location': measurement['location'],
                'timestamp': measurement['timestamp'].isoformat(),
                'aqi': measurement['aqi'],
                'aqi_standard': 'CPCB India AQI calculation method (modeled estimate; not CPCB station data)',
                'health_assessment': {
                    'risk_level': health_assessment.risk_level,
                    'recommendations': health_assessment.health_recommendations,
                    'sensitive_groups_warning': health_assessment.sensitive_groups_warning,
                    'outdoor_activity_recommendation': health_assessment.outdoor_activity_recommendation,
                },
                'pollutants': {
                    'pm25': measurement['pm25'],
                    'pm10': measurement['pm10'],
                    'no2': measurement['no2'],
                    'so2': measurement['so2'],
                    'co': measurement['co'],
                    'o3': measurement['o3']
                },
                'weather': {
                    'temperature': measurement['temperature'],
                    'humidity': measurement['humidity'],
                    'wind_speed': measurement['wind_speed'],
                    'pressure': measurement['pressure']
                },
                'data_source': measurement['data_source']
            })
        else:
            return jsonify(handle_api_error(ValueError("No current CPCB-method AQI estimate is available from Open-Meteo"))), 503
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500


# ============================================================================
# OPEN-METEO FREE API ENDPOINTS (No API key required)
# ============================================================================

@app.route('/api/openmeteo/realtime', methods=['POST'])
def collect_openmeteo_realtime():
    """Collect real-time AQ data from Open-Meteo (free) for all cities"""
    try:
        from services.openmeteo_service import collect_realtime_all
        result = collect_realtime_all()
        return format_api_response(result)
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/openmeteo/seed', methods=['POST'])
def seed_openmeteo_data():
    """
    Seed MongoDB with historical Open-Meteo data for ML training.
    Fetches up to 30 days of hourly AQ+weather for all monitored cities.
    """
    try:
        from services.openmeteo_service import seed_historical_data
        payload = request.get_json(silent=True) or {}
        days = payload.get('days', 30)
        days = min(max(int(days), 1), 30)
        result = seed_historical_data(days=days)
        total = sum(r.get('stored', 0) for r in result.values())
        response_data = {
            'message': f'Seeded {total} records from Open-Meteo',
            'days': days,
            'cities': result
        }
        if any(city_result.get('error') for city_result in result.values()):
            return jsonify({
                'status': 'error',
                'message': 'Open-Meteo seeding failed for one or more cities',
                'data': response_data
            }), 502
        return format_api_response(response_data)
    except Exception as e:
        return jsonify(handle_api_error(e)), 500

@app.route('/api/openmeteo/status', methods=['GET'])
def openmeteo_status():
    """Check if Open-Meteo API is reachable"""
    try:
        import requests as req
        resp = req.get(
            'https://air-quality-api.open-meteo.com/v1/air-quality'
            '?latitude=17.385&longitude=78.4867&current=pm2_5&timezone=auto',
            timeout=5
        )
        if resp.status_code == 200:
            data = resp.json()
            return format_api_response({
                'status': 'online',
                'pm25_hyderabad': data.get('current', {}).get('pm2_5'),
                'api': 'Open-Meteo Air Quality (Free, no key required)'
            })
        return format_api_response({'status': 'error', 'code': resp.status_code})
    except Exception as e:
        return jsonify(handle_api_error(e)), 503


@app.errorhandler(404)
def not_found(error):
    return jsonify(handle_api_error(ValueError("Endpoint not found"))), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify(handle_api_error(error)), 500

if __name__ == '__main__':
    # Initialize database connection
    db_config.connect()
    
    # Run the Flask app
    app.run(debug=True, host='0.0.0.0', port=5000)
