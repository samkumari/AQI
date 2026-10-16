"""
Open-Meteo Data Collection Service
Free API - no key required. Collects real-time AQ + weather data
and stores in MongoDB for ML model training.
"""

import requests
from datetime import datetime, timedelta
from typing import Dict, List, Optional
import math
import os
import sys
import time

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config.database import db_config
from models.air_quality_models import calculate_aqi

# Indian cities to monitor
CITIES = [
    {"name": "Delhi",     "lat": 28.6139, "lon": 77.2090},
    {"name": "Mumbai",    "lat": 19.0760, "lon": 72.8777},
    {"name": "Bangalore", "lat": 12.9716, "lon": 77.5946},
    {"name": "Chennai",   "lat": 13.0827, "lon": 80.2707},
    {"name": "Kolkata",   "lat": 22.5726, "lon": 88.3639},
    {"name": "Hyderabad", "lat": 17.3850, "lon": 78.4867},
    {"name": "Pune",      "lat": 18.5204, "lon": 73.8567},
]


def _number_or_none(value):
    """Parse an API value without replacing valid zeroes or missing data."""
    if value is None:
        return None
    try:
        number = float(value)
        return number if math.isfinite(number) else None
    except (TypeError, ValueError):
        return None


def _series_value(hourly: Dict, name: str, index: int) -> Optional[float]:
    values = hourly.get(name)
    if not isinstance(values, list) or index >= len(values):
        return None
    return _number_or_none(values[index])


def _request_json(url: str, params: Dict, timeout: int) -> Dict:
    """Retry transient network and provider failures without masking bad requests."""
    for attempt in range(3):
        try:
            response = requests.get(url, params=params, timeout=timeout)
            response.raise_for_status()
            return response.json()
        except requests.RequestException as error:
            response = getattr(error, "response", None)
            retryable_status = response is None or response.status_code == 429 or response.status_code >= 500
            if not retryable_status or attempt == 2:
                raise
            time.sleep(attempt + 1)
    raise RuntimeError("Open-Meteo request failed after retries")


def _average_window(hourly: Dict, name: str, index: int, hours: int, minimum: int) -> Optional[float]:
    start = max(0, index - hours + 1)
    values = [_series_value(hourly, name, sample) for sample in range(start, index + 1)]
    available = [value for value in values if value is not None]
    if len(available) < minimum:
        return None
    return sum(available) / len(available)


def _parse_historical_measurements(
    city: Dict, aq_hourly: Dict, weather_hourly: Dict
) -> List[Dict]:
    """Build CPCB-method estimates from the required pollutant averaging windows."""
    measurements = []
    times = aq_hourly.get("time", [])
    for index, timestamp in enumerate(times):
        try:
            measured_at = datetime.fromisoformat(timestamp)
        except (TypeError, ValueError):
            continue

        pm25 = _average_window(aq_hourly, "pm2_5", index, 24, 16)
        pm10 = _average_window(aq_hourly, "pm10", index, 24, 16)
        no2 = _average_window(aq_hourly, "nitrogen_dioxide", index, 24, 16)
        so2 = _average_window(aq_hourly, "sulphur_dioxide", index, 24, 16)
        co_ug = _average_window(aq_hourly, "carbon_monoxide", index, 8, 6)
        o3 = _average_window(aq_hourly, "ozone", index, 8, 6)
        co = co_ug / 1000 if co_ug is not None else None
        aqi = calculate_aqi(pm25, pm10, no2, so2, co, o3)
        if aqi is None:
            continue

        temperature = _series_value(weather_hourly, "temperature_2m", index)
        humidity = _series_value(weather_hourly, "relative_humidity_2m", index)
        wind_speed = _series_value(weather_hourly, "wind_speed_10m", index)
        wind_direction = _series_value(weather_hourly, "wind_direction_10m", index)
        pressure = _series_value(weather_hourly, "surface_pressure", index)

        measurements.append({
            "location": city["name"],
            "timestamp": measured_at,
            "pm25": round(pm25, 2) if pm25 is not None else None,
            "pm10": round(pm10, 2) if pm10 is not None else None,
            "no2": round(no2, 2) if no2 is not None else None,
            "so2": round(so2, 2) if so2 is not None else None,
            "co": round(co, 4) if co is not None else None,
            "o3": round(o3, 2) if o3 is not None else None,
            "aqi": aqi,
            "temperature": round(temperature, 1) if temperature is not None else None,
            "humidity": int(round(humidity)) if humidity is not None else None,
            "wind_speed": round(wind_speed, 1) if wind_speed is not None else None,
            "wind_direction": int(round(wind_direction)) if wind_direction is not None else None,
            "pressure": int(round(pressure)) if pressure is not None else None,
            "data_source": "Open-Meteo CAMS model estimate",
            "aqi_standard": "CPCB India AQI calculation method",
            "data_quality": "model_estimate",
        })
    return measurements


def fetch_openmeteo_realtime(city: Dict) -> Optional[Dict]:
    """Fetch current AQ + weather data from Open-Meteo (free, no key)"""
    try:
        lat, lon = city["lat"], city["lon"]

        aq_hourly = _request_json(
            "https://air-quality-api.open-meteo.com/v1/air-quality",
            {
                "latitude": lat,
                "longitude": lon,
                "hourly": "pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
                "past_days": 1,
                "forecast_days": 1,
                "timezone": "GMT",
            },
            30,
        ).get("hourly", {})
        wx_hourly = _request_json(
            "https://api.open-meteo.com/v1/forecast",
            {
                "latitude": lat,
                "longitude": lon,
                "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,surface_pressure,wind_direction_10m",
                "past_days": 1,
                "forecast_days": 1,
                "wind_speed_unit": "ms",
                "timezone": "GMT",
            },
            30,
        ).get("hourly", {})
        recent = _parse_historical_measurements(city, aq_hourly, wx_hourly)
        now_utc = datetime.utcnow()
        valid_recent = [item for item in recent if item["timestamp"] <= now_utc]
        if not valid_recent:
            raise ValueError("Open-Meteo did not provide enough recent pollutant averages for a CPCB-style AQI")
        latest = valid_recent[-1]

        wx_res = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,surface_pressure,wind_direction_10m",
                "wind_speed_unit": "ms",
                "timezone": "GMT",
            },
            timeout=15,
        )
        wx_res.raise_for_status()
        w = wx_res.json().get("current", {})
        temperature = _number_or_none(w.get("temperature_2m"))
        humidity = _number_or_none(w.get("relative_humidity_2m"))
        wind_speed = _number_or_none(w.get("wind_speed_10m"))
        wind_direction = _number_or_none(w.get("wind_direction_10m"))
        pressure = _number_or_none(w.get("surface_pressure"))

        latest.update({
            "temperature": round(temperature, 1) if temperature is not None else None,
            "humidity": int(round(humidity)) if humidity is not None else None,
            "wind_speed": round(wind_speed, 1) if wind_speed is not None else None,
            "wind_direction": int(round(wind_direction)) if wind_direction is not None else None,
            "pressure": int(round(pressure)) if pressure is not None else None,
        })
        return latest
    except Exception as e:
        print(f"[OpenMeteo] Error for {city['name']}: {e}")
        return None


def fetch_openmeteo_historical(city: Dict, days: int = 30) -> List[Dict]:
    """
    Fetch historical hourly AQ data from Open-Meteo for a city.
    Used to bulk-seed the database for ML model training.
    """
    if not 1 <= days <= 30:
        raise ValueError("days must be between 1 and 30")

    lat, lon = city["lat"], city["lon"]
    end_date = datetime.utcnow().date()
    start_date = end_date - timedelta(days=days)
    date_params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "timezone": "GMT",
    }

    aq_json = _request_json(
        "https://air-quality-api.open-meteo.com/v1/air-quality",
        dict(
            date_params,
            hourly="pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
        ),
        30,
    )
    aq_hourly = aq_json.get("hourly", {})
    if not aq_hourly.get("time"):
        raise ValueError("Open-Meteo returned no historical air-quality hours")

    weather_hourly = {}
    try:
        weather_json = _request_json(
            "https://archive-api.open-meteo.com/v1/archive",
            dict(
                date_params,
                hourly="temperature_2m,relative_humidity_2m,wind_speed_10m,surface_pressure,wind_direction_10m",
                wind_speed_unit="ms",
                timezone="GMT",
            ),
            30,
        )
        weather_hourly = weather_json.get("hourly", {})
    except requests.RequestException as e:
        print(f"[OpenMeteo] Historical weather unavailable for {city['name']}: {e}")

    measurements = _parse_historical_measurements(city, aq_hourly, weather_hourly)
    now = datetime.utcnow()
    return [measurement for measurement in measurements if measurement["timestamp"] <= now]


def fetch_openmeteo_forecast(city: Dict, hours: int = 72) -> List[Dict]:
    """Fetch CPCB-method forecast estimates from Open-Meteo CAMS."""
    if not 1 <= hours <= 72:
        raise ValueError("hours must be between 1 and 72")

    lat, lon = city["lat"], city["lon"]
    date_params = {
        "latitude": lat,
        "longitude": lon,
        "hourly": "pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
        "past_days": 1,
        "forecast_days": 4,
        "timezone": "GMT",
    }
    aq_hourly = _request_json(
        "https://air-quality-api.open-meteo.com/v1/air-quality",
        date_params,
        30,
    ).get("hourly", {})
    if not aq_hourly.get("time"):
        raise ValueError("Open-Meteo returned no hourly air-quality forecast")

    measurements = _parse_historical_measurements(city, aq_hourly, {})
    now = datetime.utcnow()
    forecast_end = now + timedelta(hours=hours)
    return [
        measurement
        for measurement in measurements
        if now < measurement["timestamp"] <= forecast_end
    ]


def store_measurements(measurements: List[Dict]) -> int:
    """Bulk insert measurements into MongoDB, skip duplicates"""
    if not measurements:
        return 0
    db = db_config.connect()
    if db is None:
        raise ConnectionError("Could not connect to MongoDB")
    col = db["air_quality_measurements"]
    from pymongo import UpdateOne

    operations = [
        UpdateOne(
            {"location": measurement["location"], "timestamp": measurement["timestamp"]},
            {"$set": measurement},
            upsert=True,
        )
        for measurement in measurements
    ]
    col.bulk_write(operations, ordered=False)
    return len(operations)


def seed_historical_data(days: int = 30) -> Dict:
    """Seed MongoDB with historical data from Open-Meteo for all cities"""
    if not 1 <= days <= 30:
        raise ValueError("days must be between 1 and 30")

    print(f"\n[OpenMeteo] Seeding {days} days of historical data...")
    results = {}
    for city in CITIES:
        print(f"  Fetching {city['name']}...", end=" ", flush=True)
        data = []
        results[city["name"]] = {"fetched": 0, "stored": 0}
        try:
            data = fetch_openmeteo_historical(city, days)
            results[city["name"]]["fetched"] = len(data)
            count = store_measurements(data)
            results[city["name"]]["stored"] = count
            print(f"OK: {len(data)} records fetched, {count} stored")
        except Exception as e:
            results[city["name"]]["error"] = str(e)
            print(f"FAILED: {e}")
        time.sleep(0.2)
    return results


def collect_realtime_all() -> Dict:
    """Collect real-time data for all cities and store"""
    print("\nCollecting real-time data from Open-Meteo...")
    results = []
    for city in CITIES:
        m = fetch_openmeteo_realtime(city)
        if m:
            stored = store_measurements([m])
            results.append({"city": city["name"], "aqi": m["aqi"], "stored": stored > 0})
            print(f"  OK: {city['name']}: AQI={m['aqi']}")
        else:
            results.append({"city": city["name"], "status": "failed"})
    return {"timestamp": datetime.now().isoformat(), "results": results}


# Module singleton
openmeteo_service_cities = CITIES

if __name__ == "__main__":
    # Run as script to seed database
    print("=" * 60)
    print("  Open-Meteo Data Seeder for ML Training")
    print("=" * 60)
    result = seed_historical_data(days=30)
    print(f"\n✅ Seeding complete: {sum(r['stored'] for r in result.values())} total records stored")
