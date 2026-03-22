from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple
import numpy as np
from models.air_quality_models import HealthRiskAssessment, assess_health_risk
from config.database import db_config

class HealthRiskService:
    def __init__(self):
        self.risk_thresholds = {
            'pm25': {
                'good': 12.0,
                'moderate': 35.4,
                'unhealthy_sensitive': 55.4,
                'unhealthy': 150.4,
                'very_unhealthy': 250.4
            },
            'pm10': {
                'good': 54,
                'moderate': 154,
                'unhealthy_sensitive': 254,
                'unhealthy': 354,
                'very_unhealthy': 424
            },
            'no2': {
                'good': 53,
                'moderate': 100,
                'unhealthy_sensitive': 360,
                'unhealthy': 649,
                'very_unhealthy': 1249
            },
            'o3': {
                'good': 108,
                'moderate': 140,
                'unhealthy_sensitive': 170,
                'unhealthy': 210,
                'very_unhealthy': 400
            }
        }
    
    def calculate_individual_pollutant_aqi(self, pollutant: str, concentration: float) -> int:
        """Calculate AQI for individual pollutant"""
        if pollutant not in self.risk_thresholds:
            return 0
        
        thresholds = self.risk_thresholds[pollutant]
        
        if concentration <= thresholds['good']:
            return int((50 / thresholds['good']) * concentration)
        elif concentration <= thresholds['moderate']:
            return int(50 + ((50 / (thresholds['moderate'] - thresholds['good'])) * 
                           (concentration - thresholds['good'])))
        elif concentration <= thresholds['unhealthy_sensitive']:
            return int(100 + ((50 / (thresholds['unhealthy_sensitive'] - thresholds['moderate'])) * 
                            (concentration - thresholds['moderate'])))
        elif concentration <= thresholds['unhealthy']:
            return int(150 + ((50 / (thresholds['unhealthy'] - thresholds['unhealthy_sensitive'])) * 
                            (concentration - thresholds['unhealthy_sensitive'])))
        elif concentration <= thresholds['very_unhealthy']:
            return int(200 + ((100 / (thresholds['very_unhealthy'] - thresholds['unhealthy'])) * 
                            (concentration - thresholds['unhealthy'])))
        else:
            return min(500, int(300 + ((200 / (500 - thresholds['very_unhealthy'])) * 
                                     (concentration - thresholds['very_unhealthy']))))
    
    def get_detailed_health_assessment(self, location: str, aqi: int, pollutant_levels: Dict) -> Dict:
        """Get comprehensive health risk assessment"""
        base_assessment = assess_health_risk(aqi)
        
        # Calculate individual pollutant AQIs
        pollutant_aqis = {}
        for pollutant, concentration in pollutant_levels.items():
            if pollutant in ['pm25', 'pm10', 'no2', 'o3']:
                pollutant_aqis[pollutant] = self.calculate_individual_pollutant_aqi(pollutant, concentration)
        
        # Identify primary pollutant (highest AQI)
        primary_pollutant = max(pollutant_aqis.items(), key=lambda x: x[1]) if pollutant_aqis else ('pm25', aqi)
        
        # Get specific health effects for primary pollutant
        health_effects = self.get_pollutant_health_effects(primary_pollutant[0], primary_pollutant[1])
        
        # Get population-specific recommendations
        population_recommendations = self.get_population_recommendations(aqi)
        
        # Calculate health risk score (0-100)
        risk_score = min(100, (aqi / 500) * 100)
        
        return {
            'location': location,
            'overall_aqi': aqi,
            'risk_level': base_assessment.risk_level,
            'risk_score': round(risk_score, 1),
            'primary_pollutant': {
                'name': primary_pollutant[0].upper(),
                'aqi': primary_pollutant[1],
                'concentration': pollutant_levels.get(primary_pollutant[0], 0)
            },
            'pollutant_breakdown': pollutant_aqis,
            'health_effects': health_effects,
            'general_recommendations': base_assessment.health_recommendations,
            'population_recommendations': population_recommendations,
            'sensitive_groups_warning': base_assessment.sensitive_groups_warning,
            'outdoor_activity_recommendation': base_assessment.outdoor_activity_recommendation,
            'timestamp': datetime.now().isoformat()
        }
    
    def get_pollutant_health_effects(self, pollutant: str, aqi: int) -> Dict:
        """Get specific health effects for each pollutant"""
        effects = {
            'pm25': {
                'name': 'Fine Particulate Matter (PM2.5)',
                'short_term': [],
                'long_term': [],
                'most_affected': []
            },
            'pm10': {
                'name': 'Coarse Particulate Matter (PM10)',
                'short_term': [],
                'long_term': [],
                'most_affected': []
            },
            'no2': {
                'name': 'Nitrogen Dioxide (NO₂)',
                'short_term': [],
                'long_term': [],
                'most_affected': []
            },
            'o3': {
                'name': 'Ground-level Ozone (O₃)',
                'short_term': [],
                'long_term': [],
                'most_affected': []
            }
        }
        
        if pollutant == 'pm25':
            if aqi <= 50:
                effects['pm25']['short_term'] = ['Minimal health impact']
                effects['pm25']['most_affected'] = ['None']
            elif aqi <= 100:
                effects['pm25']['short_term'] = ['Slight respiratory irritation in sensitive individuals']
                effects['pm25']['most_affected'] = ['People with heart/lung disease', 'Older adults']
            elif aqi <= 150:
                effects['pm25']['short_term'] = ['Increased respiratory symptoms', 'Reduced lung function']
                effects['pm25']['most_affected'] = ['Children', 'Adults with asthma', 'People with heart disease']
            else:
                effects['pm25']['short_term'] = ['Serious respiratory symptoms', 'Cardiovascular effects']
                effects['pm25']['most_affected'] = ['Everyone, especially sensitive groups']
            
            effects['pm25']['long_term'] = ['Increased risk of cardiovascular disease', 'Lung cancer risk', 'Premature death']
        
        elif pollutant == 'pm10':
            if aqi <= 50:
                effects['pm10']['short_term'] = ['Minimal health impact']
            elif aqi <= 100:
                effects['pm10']['short_term'] = ['Throat and eye irritation']
                effects['pm10']['most_affected'] = ['People with respiratory conditions']
            else:
                effects['pm10']['short_term'] = ['Coughing', 'Chest tightness', 'Shortness of breath']
                effects['pm10']['most_affected'] = ['Children', 'Elderly', 'People with lung disease']
        
        elif pollutant == 'no2':
            if aqi <= 50:
                effects['no2']['short_term'] = ['Minimal health impact']
            elif aqi <= 100:
                effects['no2']['short_term'] = ['Mild respiratory irritation']
                effects['no2']['most_affected'] = ['People with asthma']
            else:
                effects['no2']['short_term'] = ['Airway inflammation', 'Increased asthma attacks']
                effects['no2']['most_affected'] = ['Children', 'People with respiratory disease']
        
        elif pollutant == 'o3':
            if aqi <= 50:
                effects['o3']['short_term'] = ['Minimal health impact']
            elif aqi <= 100:
                effects['o3']['short_term'] = ['Throat irritation', 'Coughing']
                effects['o3']['most_affected'] = ['Active children and adults', 'People with asthma']
            else:
                effects['o3']['short_term'] = ['Chest pain', 'Breathing difficulty', 'Lung inflammation']
                effects['o3']['most_affected'] = ['Everyone during outdoor activities']
        
        return effects.get(pollutant, effects['pm25'])
    
    def get_population_recommendations(self, aqi: int) -> Dict:
        """Get recommendations for different population groups"""
        recommendations = {
            'general_public': [],
            'sensitive_groups': [],
            'children': [],
            'elderly': [],
            'pregnant_women': [],
            'athletes': []
        }
        
        if aqi <= 50:
            recommendations['general_public'] = ['Normal outdoor activities', 'No restrictions needed']
            recommendations['sensitive_groups'] = ['Normal outdoor activities', 'No special precautions']
            recommendations['children'] = ['Normal play and sports activities']
            recommendations['elderly'] = ['Normal outdoor activities']
            recommendations['pregnant_women'] = ['Normal outdoor activities']
            recommendations['athletes'] = ['Normal training and competition']
        
        elif aqi <= 100:
            recommendations['general_public'] = ['Normal outdoor activities for most people']
            recommendations['sensitive_groups'] = ['Consider reducing prolonged outdoor exertion', 'Watch for symptoms']
            recommendations['children'] = ['Normal activities, watch for coughing or breathing difficulty']
            recommendations['elderly'] = ['Consider reducing prolonged outdoor activities']
            recommendations['pregnant_women'] = ['Normal activities, avoid prolonged outdoor exertion']
            recommendations['athletes'] = ['Consider reducing intensity of outdoor training']
        
        elif aqi <= 150:
            recommendations['general_public'] = ['Reduce prolonged outdoor exertion', 'Take breaks during outdoor activities']
            recommendations['sensitive_groups'] = ['Avoid prolonged outdoor exertion', 'Stay indoors if experiencing symptoms']
            recommendations['children'] = ['Reduce outdoor play time', 'Avoid strenuous outdoor activities']
            recommendations['elderly'] = ['Stay indoors', 'Avoid outdoor activities']
            recommendations['pregnant_women'] = ['Limit outdoor activities', 'Stay indoors when possible']
            recommendations['athletes'] = ['Move training indoors', 'Avoid outdoor competition']
        
        else:
            recommendations['general_public'] = ['Avoid outdoor activities', 'Stay indoors', 'Use air purifiers']
            recommendations['sensitive_groups'] = ['Stay indoors', 'Keep windows closed', 'Seek medical attention if symptoms worsen']
            recommendations['children'] = ['Stay indoors', 'No outdoor activities', 'Schools should cancel outdoor events']
            recommendations['elderly'] = ['Stay indoors', 'Avoid all outdoor activities', 'Monitor health closely']
            recommendations['pregnant_women'] = ['Stay indoors', 'Avoid outdoor exposure', 'Consult healthcare provider']
            recommendations['athletes'] = ['Cancel outdoor training and events', 'Indoor activities only']
        
        return recommendations
    
    def get_historical_health_trends(self, location: str, days: int = 30) -> Dict:
        """Analyze health risk trends over time"""
        try:
            db = db_config.connect()
            measurements_collection = db['air_quality_measurements']
            
            end_date = datetime.now()
            start_date = end_date - timedelta(days=days)
            
            cursor = measurements_collection.find({
                'location': location,
                'timestamp': {'$gte': start_date, '$lte': end_date}
            }).sort('timestamp', 1)
            
            measurements = list(cursor)
            
            if not measurements:
                return {'error': 'No historical data available'}
            
            # Calculate daily averages
            daily_data = {}
            for measurement in measurements:
                date_key = measurement['timestamp'].date()
                if date_key not in daily_data:
                    daily_data[date_key] = {'aqi_values': [], 'pm25_values': []}
                
                daily_data[date_key]['aqi_values'].append(measurement['aqi'])
                daily_data[date_key]['pm25_values'].append(measurement['pm25'])
            
            # Calculate health risk distribution
            risk_distribution = {
                'good_days': 0,
                'moderate_days': 0,
                'unhealthy_sensitive_days': 0,
                'unhealthy_days': 0,
                'very_unhealthy_days': 0,
                'hazardous_days': 0
            }
            
            daily_averages = []
            for date, data in daily_data.items():
                avg_aqi = sum(data['aqi_values']) / len(data['aqi_values'])
                daily_averages.append(avg_aqi)
                
                if avg_aqi <= 50:
                    risk_distribution['good_days'] += 1
                elif avg_aqi <= 100:
                    risk_distribution['moderate_days'] += 1
                elif avg_aqi <= 150:
                    risk_distribution['unhealthy_sensitive_days'] += 1
                elif avg_aqi <= 200:
                    risk_distribution['unhealthy_days'] += 1
                elif avg_aqi <= 300:
                    risk_distribution['very_unhealthy_days'] += 1
                else:
                    risk_distribution['hazardous_days'] += 1
            
            # Calculate health impact score
            total_days = len(daily_averages)
            health_impact_score = (
                (risk_distribution['good_days'] * 0) +
                (risk_distribution['moderate_days'] * 1) +
                (risk_distribution['unhealthy_sensitive_days'] * 2) +
                (risk_distribution['unhealthy_days'] * 3) +
                (risk_distribution['very_unhealthy_days'] * 4) +
                (risk_distribution['hazardous_days'] * 5)
            ) / total_days if total_days > 0 else 0
            
            return {
                'location': location,
                'period_days': days,
                'total_days_analyzed': total_days,
                'risk_distribution': risk_distribution,
                'health_impact_score': round(health_impact_score, 2),
                'average_aqi': round(sum(daily_averages) / len(daily_averages), 1) if daily_averages else 0,
                'worst_day_aqi': max(daily_averages) if daily_averages else 0,
                'best_day_aqi': min(daily_averages) if daily_averages else 0,
                'unhealthy_days_percentage': round(
                    ((risk_distribution['unhealthy_sensitive_days'] + 
                      risk_distribution['unhealthy_days'] + 
                      risk_distribution['very_unhealthy_days'] + 
                      risk_distribution['hazardous_days']) / total_days) * 100, 1
                ) if total_days > 0 else 0
            }
            
        except Exception as e:
            return {'error': str(e)}
    
    def generate_health_alert(self, location: str, current_aqi: int, forecast_data: List[Dict]) -> Optional[Dict]:
        """Generate health alerts based on current and forecasted conditions"""
        alerts = []
        
        # Current condition alert
        if current_aqi > 150:
            alerts.append({
                'type': 'immediate',
                'severity': 'high' if current_aqi > 200 else 'medium',
                'title': 'Unhealthy Air Quality Alert',
                'message': f'Current AQI is {current_aqi}. Avoid outdoor activities.',
                'timestamp': datetime.now().isoformat()
            })
        
        # Forecast-based alerts
        if forecast_data:
            max_forecast_aqi = max([f.get('predicted_aqi', 0) for f in forecast_data])
            
            if max_forecast_aqi > 150:
                alerts.append({
                    'type': 'forecast',
                    'severity': 'medium',
                    'title': 'Air Quality Forecast Alert',
                    'message': f'Air quality expected to reach unhealthy levels (AQI {max_forecast_aqi}) in the next 24 hours.',
                    'timestamp': datetime.now().isoformat()
                })
        
        return {'alerts': alerts} if alerts else None

# Service instance
health_risk_service = HealthRiskService()
