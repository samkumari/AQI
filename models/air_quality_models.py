from datetime import datetime
from typing import Dict, List, Optional
from dataclasses import dataclass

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

def calculate_aqi(pm25: float, pm10: float, no2: float, so2: float, co: float, o3: float) -> int:
    """Calculate Air Quality Index based on pollutant concentrations"""
    
    # PM2.5 AQI calculation (24-hour average)
    pm25_breakpoints = [(0, 12, 0, 50), (12.1, 35.4, 51, 100), (35.5, 55.4, 101, 150), 
                        (55.5, 150.4, 151, 200), (150.5, 250.4, 201, 300), (250.5, 500.4, 301, 500)]
    
    def get_aqi_for_pollutant(concentration, breakpoints):
        for low_bp, high_bp, low_aqi, high_aqi in breakpoints:
            if low_bp <= concentration <= high_bp:
                return ((high_aqi - low_aqi) / (high_bp - low_bp)) * (concentration - low_bp) + low_aqi
        return 500  # Hazardous level
    
    pm25_aqi = get_aqi_for_pollutant(pm25, pm25_breakpoints)
    
    # For simplicity, using PM2.5 as primary indicator
    # In production, you'd calculate AQI for all pollutants and take the maximum
    return int(pm25_aqi)

def assess_health_risk(aqi: int) -> HealthRiskAssessment:
    """Assess health risk based on AQI value"""
    
    if aqi <= 50:
        risk_level = "Good"
        recommendations = ["Air quality is satisfactory", "Enjoy outdoor activities"]
        sensitive_warning = False
        activity_rec = "Normal outdoor activities recommended"
    elif aqi <= 100:
        risk_level = "Moderate"
        recommendations = ["Air quality is acceptable for most people", "Unusually sensitive people should consider reducing prolonged outdoor exertion"]
        sensitive_warning = True
        activity_rec = "Normal activities for most people"
    elif aqi <= 150:
        risk_level = "Unhealthy for Sensitive Groups"
        recommendations = ["Sensitive groups should reduce outdoor exertion", "Everyone else can continue normal activities"]
        sensitive_warning = True
        activity_rec = "Reduce prolonged outdoor exertion for sensitive groups"
    elif aqi <= 200:
        risk_level = "Unhealthy"
        recommendations = ["Everyone should reduce prolonged outdoor exertion", "Sensitive groups should avoid outdoor activities"]
        sensitive_warning = True
        activity_rec = "Avoid prolonged outdoor exertion"
    elif aqi <= 300:
        risk_level = "Very Unhealthy"
        recommendations = ["Everyone should avoid prolonged outdoor exertion", "Stay indoors if possible"]
        sensitive_warning = True
        activity_rec = "Avoid outdoor activities"
    else:
        risk_level = "Hazardous"
        recommendations = ["Everyone should avoid all outdoor activities", "Stay indoors and keep windows closed"]
        sensitive_warning = True
        activity_rec = "Stay indoors"
    
    return HealthRiskAssessment(
        location="",
        timestamp=datetime.now(),
        aqi=aqi,
        risk_level=risk_level,
        health_recommendations=recommendations,
        sensitive_groups_warning=sensitive_warning,
        outdoor_activity_recommendation=activity_rec
    )
