from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple
import numpy as np
from models.air_quality_models import (
    HealthRiskAssessment,
    assess_health_risk,
    calculate_pollutant_sub_index,
)
from config.database import db_config

class HealthRiskService:
    def calculate_individual_pollutant_aqi(
        self, pollutant: str, concentration: Optional[float]
    ) -> Optional[int]:
        """Calculate a pollutant sub-index using CPCB India breakpoints."""
        return calculate_pollutant_sub_index(pollutant, concentration)
    
    def get_detailed_health_assessment(self, location: str, aqi: int, pollutant_levels: Dict) -> Dict:
        """Get comprehensive health risk assessment"""
        base_assessment = assess_health_risk(aqi)
        
        # Calculate individual pollutant AQIs
        pollutant_aqis = {}
        for pollutant, concentration in pollutant_levels.items():
            sub_index = self.calculate_individual_pollutant_aqi(pollutant, concentration)
            if sub_index is not None:
                pollutant_aqis[pollutant] = sub_index
        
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
            },
            'so2': {
                'name': 'Sulfur Dioxide (SO₂)',
                'short_term': [],
                'long_term': [],
                'most_affected': []
            },
            'co': {
                'name': 'Carbon Monoxide (CO)',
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
                effects['pm25']['short_term'] = ['Unusually sensitive people may notice symptoms']
                effects['pm25']['most_affected'] = ['People with heart or lung disease']
            elif aqi <= 200:
                effects['pm25']['short_term'] = ['Respiratory discomfort is more likely for sensitive groups']
                effects['pm25']['most_affected'] = ['Children', 'Older adults', 'People with heart or lung disease']
            elif aqi <= 300:
                effects['pm25']['short_term'] = ['Prolonged exposure can cause breathing discomfort']
                effects['pm25']['most_affected'] = ['Sensitive groups and people with prolonged outdoor exposure']
            elif aqi <= 400:
                effects['pm25']['short_term'] = ['Prolonged exposure can cause respiratory illness']
                effects['pm25']['most_affected'] = ['Everyone, especially sensitive groups']
            else:
                effects['pm25']['short_term'] = ['Severe exposure conditions may affect healthy people as well as sensitive groups']
                effects['pm25']['most_affected'] = ['Everyone']
            
            effects['pm25']['long_term'] = ['Increased risk of cardiovascular disease', 'Lung cancer risk', 'Premature death']
        
        elif pollutant == 'pm10':
            if aqi <= 50:
                effects['pm10']['short_term'] = ['Minimal health impact']
            elif aqi <= 100:
                effects['pm10']['short_term'] = ['Unusually sensitive people may notice irritation']
                effects['pm10']['most_affected'] = ['People with respiratory conditions']
            elif aqi <= 200:
                effects['pm10']['short_term'] = ['Respiratory discomfort is more likely for sensitive groups']
                effects['pm10']['most_affected'] = ['Children', 'Older adults', 'People with lung disease']
            elif aqi <= 300:
                effects['pm10']['short_term'] = ['Prolonged exposure can cause breathing discomfort']
                effects['pm10']['most_affected'] = ['Everyone during prolonged outdoor exposure']
            else:
                effects['pm10']['short_term'] = ['Prolonged exposure can cause respiratory illness']
                effects['pm10']['most_affected'] = ['Everyone, especially sensitive groups']
        
        elif pollutant == 'no2':
            if aqi <= 50:
                effects['no2']['short_term'] = ['Minimal health impact']
            elif aqi <= 100:
                effects['no2']['short_term'] = ['Unusually sensitive people may notice respiratory irritation']
                effects['no2']['most_affected'] = ['People with asthma']
            elif aqi <= 200:
                effects['no2']['short_term'] = ['Respiratory discomfort is more likely for sensitive groups']
                effects['no2']['most_affected'] = ['Children', 'People with asthma or lung disease']
            elif aqi <= 300:
                effects['no2']['short_term'] = ['Prolonged exposure can increase respiratory discomfort']
                effects['no2']['most_affected'] = ['Everyone during prolonged outdoor exposure']
            else:
                effects['no2']['short_term'] = ['Prolonged exposure can cause respiratory illness']
                effects['no2']['most_affected'] = ['Everyone, especially people with asthma']
        
        elif pollutant == 'o3':
            if aqi <= 50:
                effects['o3']['short_term'] = ['Minimal health impact']
            elif aqi <= 100:
                effects['o3']['short_term'] = ['Unusually sensitive people may notice irritation during outdoor exertion']
                effects['o3']['most_affected'] = ['People with asthma']
            elif aqi <= 200:
                effects['o3']['short_term'] = ['Respiratory discomfort is more likely during outdoor exertion']
                effects['o3']['most_affected'] = ['Children', 'People with asthma', 'People exercising outdoors']
            elif aqi <= 300:
                effects['o3']['short_term'] = ['Prolonged outdoor exertion can cause breathing discomfort']
                effects['o3']['most_affected'] = ['Everyone during prolonged outdoor exertion']
            else:
                effects['o3']['short_term'] = ['Prolonged exposure can cause respiratory illness']
                effects['o3']['most_affected'] = ['Everyone, especially sensitive groups']

        elif pollutant in ('so2', 'co'):
            if aqi <= 100:
                effects[pollutant]['short_term'] = ['No significant effects are expected for most people']
            elif aqi <= 200:
                effects[pollutant]['short_term'] = ['Sensitive people may experience breathing discomfort']
                effects[pollutant]['most_affected'] = ['People with asthma or heart and lung disease']
            elif aqi <= 300:
                effects[pollutant]['short_term'] = ['Breathing discomfort may affect people during prolonged exposure']
                effects[pollutant]['most_affected'] = ['Sensitive groups and people with prolonged outdoor exposure']
            else:
                effects[pollutant]['short_term'] = ['Avoid exposure and seek medical advice for severe symptoms']
                effects[pollutant]['most_affected'] = ['Everyone, especially sensitive groups']
        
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
            recommendations['general_public'] = ['Most people can continue usual activities']
            recommendations['sensitive_groups'] = ['Watch for symptoms and reduce strenuous outdoor activity if symptoms occur']
            recommendations['children'] = ['Usual activities; monitor for coughing or breathing discomfort']
            recommendations['elderly'] = ['Usual activities; reduce prolonged exertion if symptoms occur']
            recommendations['pregnant_women'] = ['Avoid prolonged strenuous exertion if feeling unwell']
            recommendations['athletes'] = ['Usual training; reduce intensity if symptoms occur']

        elif aqi <= 200:
            recommendations['general_public'] = ['Most people can continue usual activities; reduce prolonged exertion if symptoms occur']
            recommendations['sensitive_groups'] = ['Limit prolonged outdoor exertion']
            recommendations['children'] = ['Limit prolonged outdoor play and strenuous activity']
            recommendations['elderly'] = ['Limit prolonged outdoor exertion']
            recommendations['pregnant_women'] = ['Limit prolonged outdoor exertion']
            recommendations['athletes'] = ['Reduce prolonged outdoor training']

        elif aqi <= 300:
            recommendations['general_public'] = ['Reduce prolonged or strenuous outdoor activity']
            recommendations['sensitive_groups'] = ['Avoid outdoor exertion and stay in cleaner indoor air']
            recommendations['children'] = ['Avoid strenuous outdoor activities']
            recommendations['elderly'] = ['Avoid prolonged outdoor activities']
            recommendations['pregnant_women'] = ['Reduce outdoor exposure']
            recommendations['athletes'] = ['Move strenuous training indoors']

        elif aqi <= 400:
            recommendations['general_public'] = ['Avoid outdoor exercise and reduce outdoor exposure']
            recommendations['sensitive_groups'] = ['Remain indoors in cleaner air; keep windows closed during pollution peaks']
            recommendations['children'] = ['Stay indoors; avoid outdoor play']
            recommendations['elderly'] = ['Stay indoors in cleaner air']
            recommendations['pregnant_women'] = ['Stay indoors in cleaner air']
            recommendations['athletes'] = ['Avoid outdoor training']

        else:
            recommendations['general_public'] = ['Avoid outdoor exposure and move activities indoors']
            recommendations['sensitive_groups'] = ['Stay in cleaner indoor air and seek medical care for severe symptoms']
            recommendations['children'] = ['Stay indoors; avoid outdoor activity']
            recommendations['elderly'] = ['Stay indoors; seek medical help for severe symptoms']
            recommendations['pregnant_women'] = ['Stay indoors; seek medical advice for symptoms']
            recommendations['athletes'] = ['Cancel outdoor training and events']
        
        return recommendations
    
    def get_historical_health_trends(self, location: str, days: int = 30) -> Dict:
        """Analyze health risk trends over time"""
        try:
            db = db_config.connect()
            measurements_collection = db['air_quality_measurements']
            
            end_date = datetime.utcnow()
            start_date = end_date - timedelta(days=days)
            
            cursor = measurements_collection.find({
                'location': location,
                'data_source': 'Open-Meteo CAMS model estimate',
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
                'satisfactory_days': 0,
                'moderate_days': 0,
                'poor_days': 0,
                'very_poor_days': 0,
                'severe_days': 0
            }
            
            daily_averages = []
            for date, data in daily_data.items():
                avg_aqi = sum(data['aqi_values']) / len(data['aqi_values'])
                daily_averages.append(avg_aqi)
                
                if avg_aqi <= 50:
                    risk_distribution['good_days'] += 1
                elif avg_aqi <= 100:
                    risk_distribution['satisfactory_days'] += 1
                elif avg_aqi <= 200:
                    risk_distribution['moderate_days'] += 1
                elif avg_aqi <= 300:
                    risk_distribution['poor_days'] += 1
                elif avg_aqi <= 400:
                    risk_distribution['very_poor_days'] += 1
                else:
                    risk_distribution['severe_days'] += 1
            
            # Calculate health impact score
            total_days = len(daily_averages)
            health_impact_score = (
                (risk_distribution['good_days'] * 0) +
                (risk_distribution['satisfactory_days'] * 1) +
                (risk_distribution['moderate_days'] * 2) +
                (risk_distribution['poor_days'] * 3) +
                (risk_distribution['very_poor_days'] * 4) +
                (risk_distribution['severe_days'] * 5)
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
                    ((risk_distribution['poor_days'] +
                      risk_distribution['very_poor_days'] +
                      risk_distribution['severe_days']) / total_days) * 100, 1
                ) if total_days > 0 else 0
            }
            
        except Exception as e:
            return {'error': str(e)}
    
    def generate_health_alert(self, location: str, current_aqi: int, forecast_data: List[Dict]) -> Optional[Dict]:
        """Generate health alerts based on current and forecasted conditions"""
        alerts = []
        
        # CPCB "Moderate" and above warrants a tailored exposure advisory.
        if current_aqi > 100:
            assessment = assess_health_risk(current_aqi)
            severity = "high" if current_aqi > 300 else "medium" if current_aqi > 200 else "low"
            category = assessment.risk_level
            alerts.append({
                'type': 'immediate',
                'severity': severity,
                'title': '{} Air Quality Advisory'.format(category),
                'message': 'Current CPCB-method AQI estimate is {}. {}'.format(
                    current_aqi,
                    assessment.health_recommendations[0],
                ),
                'timestamp': datetime.now().isoformat()
            })
        
        # Forecast-based alerts
        if forecast_data:
            max_forecast_aqi = max([f.get('predicted_aqi', 0) for f in forecast_data])
            
            if max_forecast_aqi > 100:
                assessment = assess_health_risk(max_forecast_aqi)
                alerts.append({
                    'type': 'forecast',
                    'severity': 'high' if max_forecast_aqi > 300 else 'medium' if max_forecast_aqi > 200 else 'low',
                    'title': 'Air Quality Forecast Alert',
                    'message': 'CPCB-method forecast may reach {} (AQI {}). {}'.format(
                        assessment.risk_level,
                        max_forecast_aqi,
                        assessment.health_recommendations[0],
                    ),
                    'timestamp': datetime.now().isoformat()
                })
        
        return {'alerts': alerts} if alerts else None

# Service instance
health_risk_service = HealthRiskService()
