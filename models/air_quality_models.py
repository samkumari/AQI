from datetime import datetime
from typing import Dict, List, Optional
from dataclasses import dataclass
import math

@dataclass
class AirQualityMeasurement:
    location: str
    timestamp: datetime
    pm25: float  # PM2.5 concentration (μg/m³)
    pm10: float  # PM10 concentration (μg/m³)
    no2: float   # Nitrogen dioxide (μg/m³)
    so2: float   # Sulfur dioxide (μg/m³)
    co: float    # Carbon monoxide (mg/m³)
    o3: float    # Ozone (μg/m³)
    aqi: int     # Air Quality Index
    temperature: float
    humidity: float
    wind_speed: float
    wind_direction: float
    pressure: float

@dataclass
class WeatherData:
    location: str
    timestamp: datetime
    temperature: float
    humidity: float
    pressure: float
    wind_speed: float
    wind_direction: float
    visibility: float
    uv_index: float

@dataclass
class AirQualityPrediction:
    location: str
    prediction_date: datetime
    predicted_aqi: int
    predicted_pm25: float
    predicted_pm10: float
    confidence_score: float
    model_used: str  # 'ARIMA' or 'LSTM'
    created_at: datetime

@dataclass
class HealthRiskAssessment:
    location: str
    timestamp: datetime
    aqi: int
    risk_level: str  # 'Good', 'Moderate', 'Unhealthy for Sensitive Groups', 'Unhealthy', 'Very Unhealthy', 'Hazardous'
    health_recommendations: List[str]
    sensitive_groups_warning: bool
    outdoor_activity_recommendation: str


CPCB_BREAKPOINTS = {
    "pm25": [(0, 30, 0, 50), (31, 60, 51, 100), (61, 90, 101, 200),
             (91, 120, 201, 300), (121, 250, 301, 400), (251, 500, 401, 500)],
    "pm10": [(0, 50, 0, 50), (51, 100, 51, 100), (101, 250, 101, 200),
             (251, 350, 201, 300), (351, 430, 301, 400), (431, 600, 401, 500)],
    "no2": [(0, 40, 0, 50), (41, 80, 51, 100), (81, 180, 101, 200),
            (181, 280, 201, 300), (281, 400, 301, 400), (401, 800, 401, 500)],
    "so2": [(0, 40, 0, 50), (41, 80, 51, 100), (81, 380, 101, 200),
            (381, 800, 201, 300), (801, 1600, 301, 400), (1601, 2000, 401, 500)],
    "co": [(0, 1, 0, 50), (1.1, 2, 51, 100), (2.1, 10, 101, 200),
           (10.1, 17, 201, 300), (17.1, 34, 301, 400), (34.1, 50, 401, 500)],
    "o3": [(0, 50, 0, 50), (51, 100, 51, 100), (101, 168, 101, 200),
           (169, 208, 201, 300), (209, 748, 301, 400), (749, 1000, 401, 500)],
}


def _pollutant_sub_index(
    concentration: Optional[float], breakpoints: List[tuple], decimal_places: int = 0
) -> Optional[int]:
    if concentration is None or concentration < 0:
        return None
    scale = 10 ** decimal_places
    concentration = math.floor(concentration * scale) / scale
    for low, high, index_low, index_high in breakpoints:
        if low <= concentration <= high:
            if high == low:
                return index_high
            index = index_low + (index_high - index_low) * (concentration - low) / (high - low)
            return max(0, min(500, int(round(index))))
    return 500 if concentration > breakpoints[-1][1] else None


def calculate_pollutant_sub_index(pollutant: str, concentration: Optional[float]) -> Optional[int]:
    """Calculate a single pollutant sub-index using CPCB India breakpoints."""
    breakpoints = CPCB_BREAKPOINTS.get(pollutant)
    if breakpoints is None:
        return None
    return _pollutant_sub_index(
        concentration,
        breakpoints,
        1 if pollutant == "co" else 0,
    )


def calculate_aqi(
    pm25: Optional[float],
    pm10: Optional[float],
    no2: Optional[float],
    so2: Optional[float],
    co: Optional[float],
    o3: Optional[float],
) -> Optional[int]:
    """Calculate a CPCB India AQI estimate from correctly averaged concentrations.

    PM concentrations and gases except CO are in μg/m³; CO is in mg/m³.
    The caller must provide the CPCB averaging windows (24 hours for PM/NO2/SO2
    and 8 hours for CO/O3). A reportable AQI needs three pollutant sub-indices,
    including at least one particulate pollutant.
    """
    values = {"pm25": pm25, "pm10": pm10, "no2": no2, "so2": so2, "co": co, "o3": o3}
    indices = {}
    for name, value in values.items():
        index = calculate_pollutant_sub_index(name, value)
        if index is not None:
            indices[name] = index
    if len(indices) < 3 or not ({"pm25", "pm10"} & set(indices)):
        return None
    return max(indices.values())

def assess_health_risk(aqi: int) -> HealthRiskAssessment:
    """Provide general exposure guidance using CPCB India AQI categories."""
    
    if aqi <= 50:
        risk_level = "Good"
        recommendations = ["Air quality is satisfactory", "Enjoy outdoor activities"]
        sensitive_warning = False
        activity_rec = "Normal outdoor activities recommended"
    elif aqi <= 100:
        risk_level = "Satisfactory"
        recommendations = ["Air quality is satisfactory; unusually sensitive people should watch for symptoms."]
        sensitive_warning = False
        activity_rec = "Most people can continue usual activities; sensitive people should monitor symptoms"
    elif aqi <= 200:
        risk_level = "Moderate"
        recommendations = ["Children, older adults, and people with heart or lung disease should limit prolonged outdoor exertion."]
        sensitive_warning = True
        activity_rec = "Reduce prolonged outdoor exertion for sensitive groups"
    elif aqi <= 300:
        risk_level = "Poor"
        recommendations = ["Everyone should reduce prolonged outdoor exertion", "Sensitive groups should avoid outdoor exertion"]
        sensitive_warning = True
        activity_rec = "Reduce prolonged outdoor exertion"
    elif aqi <= 400:
        risk_level = "Very Poor"
        recommendations = ["Avoid outdoor exercise; sensitive groups should remain indoors in cleaner air."]
        sensitive_warning = True
        activity_rec = "Avoid outdoor exertion and stay in cleaner indoor air"
    else:
        risk_level = "Severe"
        recommendations = ["Avoid outdoor exposure and move activities indoors to cleaner air.", "Seek urgent care for severe symptoms."]
        sensitive_warning = True
        activity_rec = "Avoid outdoor exposure"
    
    return HealthRiskAssessment(
        location="",
        timestamp=datetime.now(),
        aqi=aqi,
        risk_level=risk_level,
        health_recommendations=recommendations,
        sensitive_groups_warning=sensitive_warning,
        outdoor_activity_recommendation=activity_rec
    )
