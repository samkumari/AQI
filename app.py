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
from services.openweather_service import openweather_service
from services.waqi_service import waqi_service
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
from models.air_quality_models import AirQualityMeasurement, assess_health_risk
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
    """Get current air quality for a specific location (uses WAQI + OpenWeather)"""
    try:
        lat = request.args.get('lat', type=float)
        lon = request.args.get('lon', type=float)
        coords = None

        use_local_only = os.getenv('USE_LOCAL_DB_ONLY', 'true').lower() in ('1', 'true', 'yes')

        # Use explicit coordinates first (map-requests route this way)
        db = db_config.connect()
        if lat is not None and lon is not None:
            coords = { 'lat': lat, 'lon': lon }
            source_location = location
        else:
            # Normalize and look up city in database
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

        measurement = None
        data_source = None

        # Local DB only mode (as requested) bypasses external APIs
        if use_local_only:
            measurements_collection = db['air_quality_measurements']
            last_doc = measurements_collection.find_one(
                {"location": source_location},
                sort=[("timestamp", -1)]
            )
            if last_doc:
                measurement = AirQualityMeasurement(
                    location=last_doc.get('location', source_location),
                    timestamp=last_doc.get('timestamp', datetime.now()),
                    pm25=last_doc.get('pm25', 0),
                    pm10=last_doc.get('pm10', 0),
                    no2=last_doc.get('no2', 0),
                    so2=last_doc.get('so2', 0),
                    co=last_doc.get('co', 0),
                    o3=last_doc.get('o3', 0),
                    aqi=last_doc.get('aqi', 0),
                    temperature=last_doc.get('temperature', 0),
                    humidity=last_doc.get('humidity', 0),
                    wind_speed=last_doc.get('wind_speed', 0),
                    wind_direction=last_doc.get('wind_direction', 0),
                    pressure=last_doc.get('pressure', 0)
                )
                data_source = 'LocalDB'
                print(f"Using local DB measurement for {source_location} (local-only mode)")

            if measurement:
                health_assessment = assess_health_risk(measurement.aqi)
                response_data = {
                    "location": measurement.location,
                    "timestamp": measurement.timestamp.isoformat(),
                    "data_source": data_source,
                    "air_quality": {
                        "aqi": measurement.aqi,
                        "pm25": measurement.pm25,
                        "pm10": measurement.pm10,
                        "no2": measurement.no2,
                        "so2": measurement.so2,
                        "co": measurement.co,
                        "o3": measurement.o3
                    },
                    "weather": {
                        "temperature": measurement.temperature,
                        "humidity": measurement.humidity,
                        "wind_speed": measurement.wind_speed,
                        "wind_direction": measurement.wind_direction,
                        "pressure": measurement.pressure
                    },
                    "health_assessment": {
                        "risk_level": health_assessment.risk_level,
                        "recommendations": health_assessment.health_recommendations,
                        "sensitive_groups_warning": health_assessment.sensitive_groups_warning,
                        "outdoor_activity_recommendation": health_assessment.outdoor_activity_recommendation
                    }
                }
                return format_api_response(response_data)

            return jsonify(handle_api_error(ValueError("No local historical data available for location"))), 404

        # Try WAQI first (more comprehensive global coverage)
        if waqi_service.is_available():
            measurement = waqi_service.get_current_air_quality_by_coords(
                coords['lat'], coords['lon'], source_location
            )
            if measurement:
                data_source = 'WAQI'
                print(f"Using WAQI data for {source_location}")

        # Fall back to OpenWeather if WAQI fails or is unavailable
        if not measurement:
            measurement = openweather_service.get_current_air_quality(
                coords['lat'], coords['lon'], source_location
            )
            if measurement:
                data_source = 'OpenWeather'
                print(f"Using OpenWeather data for {source_location}")

        # Last fallback: building from existing database records only
        if not measurement:
            measurements_collection = db['air_quality_measurements']
            last_doc = measurements_collection.find_one(
                {"location": source_location},
                sort=[("timestamp", -1)]
            )
            if last_doc:
                measurement = AirQualityMeasurement(
                    location=last_doc.get('location', source_location),
                    timestamp=last_doc.get('timestamp', datetime.now()),
                    pm25=last_doc.get('pm25', 0),
                    pm10=last_doc.get('pm10', 0),
                    no2=last_doc.get('no2', 0),
                    so2=last_doc.get('so2', 0),
                    co=last_doc.get('co', 0),
                    o3=last_doc.get('o3', 0),
                    aqi=last_doc.get('aqi', 0),
                    temperature=last_doc.get('temperature', 0),
                    humidity=last_doc.get('humidity', 0),
                    wind_speed=last_doc.get('wind_speed', 0),
                    wind_direction=last_doc.get('wind_direction', 0),
                    pressure=last_doc.get('pressure', 0)
                )
                data_source = 'LocalDB'
                print(f"Using local DB measurement for {source_location}")

        if not measurement:
            return jsonify(handle_api_error(ValueError("Failed to fetch current air quality data from all sources"))), 503
        
        # Store measurement
        if data_source == 'WAQI':
            waqi_service.store_measurement(measurement)
        else:
            openweather_service.store_measurement(measurement)
        
        # Assess health risk
        health_assessment = assess_health_risk(measurement.aqi)
        
        response_data = {
            "location": measurement.location,
            "timestamp": measurement.timestamp.isoformat(),
            "data_source": data_source,  # Indicate which API was used
            "air_quality": {
                "aqi": measurement.aqi,
                "pm25": measurement.pm25,
                "pm10": measurement.pm10,
                "no2": measurement.no2,
                "so2": measurement.so2,
                "co": measurement.co,
                "o3": measurement.o3
            },
            "weather": {
                "temperature": measurement.temperature,
                "humidity": measurement.humidity,
                "wind_speed": measurement.wind_speed,
                "wind_direction": measurement.wind_direction,
                "pressure": measurement.pressure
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
        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)
        
        # Query historical data
        cursor = measurements_collection.find({
            "location": location,
            "timestamp": {"$gte": start_date, "$lte": end_date}
        }).sort("timestamp", 1)
        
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
    """Get air quality forecast for a location (supports up to 7 days)"""
    try:
        lat = request.args.get('lat', type=float)
        lon = request.args.get('lon', type=float)
        
        if lat is not None and lon is not None:
            # Use provided coordinates - but for forecast, we need historical data
            # For now, we'll use the location name for forecast since it requires historical data
            pass
        else:
            # Normalize location name to match database
            location = normalize_location_name(location)
        
        # Get query parameters
        hours = request.args.get('hours', 168, type=int)  # Default to 7 days
        hours = min(hours, 168)  # Limit to 168 hours (7 days)
        model_type = request.args.get('model', 'ensemble')  # ensemble, arima, or lstm
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get recent historical data for model training
        # Use 14 days for better 7-day forecasts
        end_date = datetime.now()
        start_date = end_date - timedelta(days=14)  # Use last 14 days for training
        
        cursor = measurements_collection.find({
            "location": location,
            "timestamp": {"$gte": start_date, "$lte": end_date}
        }).sort("timestamp", 1)
        
        historical_aqi = [doc['aqi'] for doc in cursor]
        
        # Validate sufficient data
        min_required = max(48, hours * 2)

        if len(historical_aqi) < min_required:
            # Use existing recent data instead of failing when API/model integration is not available
            if historical_aqi:
                last_aqi = historical_aqi[-1]
            else:
                last_doc = measurements_collection.find_one({"location": location}, sort=[("timestamp", -1)])
                last_aqi = last_doc['aqi'] if last_doc else 0

            forecast_values = [last_aqi] * hours
            forecast_results = {
                'model_type': 'LocalFallback',
                'forecasts': forecast_values,
                'confidence_scores': [50] * hours,
                'training_metrics': { 'method': 'fallback', 'samples': len(historical_aqi) }
            }
        else:
            # Generate forecast based on model type
            if model_type == 'ensemble':
                ef = get_ensemble_forecaster()
                if ef is None:
                    return jsonify(handle_api_error(ValueError("ML forecaster not available"))), 500
                forecast_results = ef.predict_air_quality(historical_aqi, hours)
            elif model_type == 'arima':
                from ml_models.arima_model import ARIMAForecaster
                arima_forecaster = ARIMAForecaster()
                forecast_results = arima_forecaster.predict_air_quality(historical_aqi, hours)
            elif model_type == 'lstm':
                from ml_models.lstm_model import LSTMForecaster
                lstm_forecaster = LSTMForecaster()
                forecast_results = lstm_forecaster.predict_air_quality(historical_aqi, hours)
            else:
                return jsonify(handle_api_error(ValueError("Invalid model type"))), 400
            return jsonify(handle_api_error(ValueError(forecast_results['error']))), 500
        
        # Create forecast timestamps
        forecast_timestamps = []
        current_time = datetime.now()
        for i in range(len(forecast_results['forecasts'])):
            forecast_time = current_time + timedelta(hours=i+1)
            forecast_timestamps.append(forecast_time.isoformat())
        
        # Assess health risks for forecasted values
        health_forecasts = []
        for aqi_value in forecast_results['forecasts']:
            health_assessment = assess_health_risk(int(aqi_value))
            health_forecasts.append({
                "risk_level": health_assessment.risk_level,
                "recommendations": health_assessment.health_recommendations
            })
        
        response_data = {
            "location": location,
            "model_type": forecast_results['model_type'],
            "forecast_horizon": f"{hours} hours ({hours // 24} days)" if hours >= 24 else f"{hours} hours",
            "forecasts": [
                {
                    "timestamp": timestamp,
                    "predicted_aqi": int(aqi),
                    "confidence_score": confidence,
                    "health_assessment": health_forecast
                }
                for timestamp, aqi, confidence, health_forecast in zip(
                    forecast_timestamps,
                    forecast_results['forecasts'],
                    forecast_results['confidence_scores'],
                    health_forecasts
                )
            ],
            "model_performance": forecast_results.get('training_metrics', {})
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
            {"location": location},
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
        end_date = datetime.now()
        start_date = end_date - timedelta(days=30)
        
        cursor = measurements_collection.find({
            "location": location,
            "timestamp": {"$gte": start_date, "$lte": end_date}
        }).sort("timestamp", 1)
        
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
                "moderate": len([aqi for aqi in aqi_values if 51 <= aqi <= 100]),
                "unhealthy_sensitive": len([aqi for aqi in aqi_values if 101 <= aqi <= 150]),
                "unhealthy": len([aqi for aqi in aqi_values if 151 <= aqi <= 200]),
                "very_unhealthy": len([aqi for aqi in aqi_values if 201 <= aqi <= 300]),
                "hazardous": len([aqi for aqi in aqi_values if aqi > 300])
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
        location = request.args.get('location', 'New York')
        
        db = db_config.connect()
        measurements_collection = db['air_quality_measurements']
        
        # Get historical data
        end_date = datetime.now()
        start_date = end_date - timedelta(days=14)  # 2 weeks of data
        
        cursor = measurements_collection.find({
            "location": location,
            "timestamp": {"$gte": start_date, "$lte": end_date}
        }).sort("timestamp", 1)
        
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
            {"location": location},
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
            {"location": location},
            sort=[("timestamp", -1)]
        )
        
        if not latest_measurement:
            return jsonify(handle_api_error(ValueError(f"No data found for location '{location}'"))), 404
        
        # Get forecast data for alert generation
        try:
            forecast_response = requests.get(f"http://localhost:5000/api/forecast/{location}?hours=24")
            forecast_data = forecast_response.json().get('data', {}).get('forecasts', []) if forecast_response.status_code == 200 else []
        except:
            forecast_data = []
        
        # Generate alerts
        alerts = health_risk_service.generate_health_alert(
            location, latest_measurement['aqi'], forecast_data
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
            {"location": location},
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
            {"location": location},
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
    """Force fetch fresh real-time data for a specific location"""
    try:
        from services.realtime_collector_service import realtime_collector_service
        
        # Normalize location name
        location = normalize_location_name(location)
        
        # Find city in the list
        city = next((c for c in realtime_collector_service.cities if c['name'] == location), None)
        
        if not city:
            return jsonify(handle_api_error(ValueError(f"Location '{location}' not found"))), 404
        
        # Fetch fresh data
        measurement = realtime_collector_service.fetch_current_aqi(city)
        
        if measurement:
            # Store it
            realtime_collector_service.store_measurement(measurement)
            
            # Return the data
            return format_api_response({
                'location': measurement['location'],
                'timestamp': measurement['timestamp'].isoformat(),
                'aqi': measurement['aqi'],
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
            return jsonify(handle_api_error(ValueError("Failed to fetch real-time data"))), 500
        
    except Exception as e:
        return jsonify(handle_api_error(e)), 500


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
