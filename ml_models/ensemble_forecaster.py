import numpy as np
from typing import List, Dict, Tuple
from ml_models.arima_model import ARIMAForecaster
from ml_models.lstm_model import LSTMForecaster

class EnsembleForecaster:
    def __init__(self, arima_weight: float = 0.4, lstm_weight: float = 0.6):
        self.arima_forecaster = ARIMAForecaster()
        self.lstm_forecaster = LSTMForecaster()
        self.arima_weight = arima_weight
        self.lstm_weight = lstm_weight
        
        # Ensure weights sum to 1
        total_weight = arima_weight + lstm_weight
        self.arima_weight = arima_weight / total_weight
        self.lstm_weight = lstm_weight / total_weight
    
    def predict_air_quality(self, historical_data: List[float], forecast_hours: int = 24) -> Dict:
        """Generate ensemble predictions combining ARIMA and LSTM"""
        try:
            # Get predictions from both models
            arima_results = self.arima_forecaster.predict_air_quality(historical_data, forecast_hours)
            lstm_results = self.lstm_forecaster.predict_air_quality(historical_data, forecast_hours)
            
            # Check if both models succeeded
            arima_success = 'error' not in arima_results and len(arima_results['forecasts']) > 0
            lstm_success = 'error' not in lstm_results and len(lstm_results['forecasts']) > 0
            
            if not arima_success and not lstm_success:
                return {
                    'model_type': 'Ensemble',
                    'error': 'Both ARIMA and LSTM models failed',
                    'forecasts': [],
                    'confidence_scores': []
                }
            elif not arima_success:
                # Use only LSTM
                lstm_results['model_type'] = 'LSTM (fallback)'
                return lstm_results
            elif not lstm_success:
                # Use only ARIMA
                arima_results['model_type'] = 'ARIMA (fallback)'
                return arima_results
            
            # Combine predictions
            arima_forecasts = np.array(arima_results['forecasts'])
            lstm_forecasts = np.array(lstm_results['forecasts'])
            
            # Ensure same length
            min_length = min(len(arima_forecasts), len(lstm_forecasts))
            arima_forecasts = arima_forecasts[:min_length]
            lstm_forecasts = lstm_forecasts[:min_length]
            
            # Weighted ensemble
            ensemble_forecasts = (self.arima_weight * arima_forecasts + 
                                self.lstm_weight * lstm_forecasts)
            
            # Combine confidence scores
            arima_confidence = np.array(arima_results['confidence_scores'][:min_length])
            lstm_confidence = np.array(lstm_results['confidence_scores'][:min_length])
            
            # Weighted confidence
            ensemble_confidence = (self.arima_weight * arima_confidence + 
                                 self.lstm_weight * lstm_confidence)
            
            # Calculate ensemble confidence intervals
            ensemble_conf_intervals = []
            if (arima_results.get('confidence_intervals') and 
                lstm_results.get('confidence_intervals')):
                
                arima_intervals = np.array(arima_results['confidence_intervals'][:min_length])
                lstm_intervals = np.array(lstm_results['confidence_intervals'][:min_length])
                
                # Weighted combination of intervals
                ensemble_intervals = (self.arima_weight * arima_intervals + 
                                    self.lstm_weight * lstm_intervals)
                ensemble_conf_intervals = ensemble_intervals.tolist()
            
            return {
                'model_type': 'Ensemble',
                'forecasts': ensemble_forecasts.tolist(),
                'confidence_intervals': ensemble_conf_intervals,
                'confidence_scores': ensemble_confidence.tolist(),
                'forecast_horizon': min_length,
                'weights': {
                    'arima': self.arima_weight,
                    'lstm': self.lstm_weight
                },
                'individual_results': {
                    'arima': arima_results,
                    'lstm': lstm_results
                }
            }
            
        except Exception as e:
            print(f"Error in ensemble prediction: {e}")
            return {
                'model_type': 'Ensemble',
                'error': str(e),
                'forecasts': [],
                'confidence_scores': []
            }
    
    def evaluate_model_performance(self, historical_data: List[float], test_size: int = 24) -> Dict:
        """Evaluate performance of individual models and ensemble"""
        try:
            if len(historical_data) < test_size + 48:  # Need enough data for training and testing
                return {'error': 'Insufficient data for evaluation'}
            
            # Split data
            train_data = historical_data[:-test_size]
            test_data = historical_data[-test_size:]
            
            # Get predictions
            arima_pred = self.arima_forecaster.predict_air_quality(train_data, test_size)
            lstm_pred = self.lstm_forecaster.predict_air_quality(train_data, test_size)
            ensemble_pred = self.predict_air_quality(train_data, test_size)
            
            # Calculate metrics
            def calculate_metrics(predictions: List[float], actual: List[float]) -> Dict:
                if len(predictions) == 0:
                    return {'mae': float('inf'), 'rmse': float('inf'), 'mape': float('inf')}
                
                pred_array = np.array(predictions[:len(actual)])
                actual_array = np.array(actual[:len(predictions)])
                
                mae = np.mean(np.abs(pred_array - actual_array))
                rmse = np.sqrt(np.mean((pred_array - actual_array) ** 2))
                mape = np.mean(np.abs((actual_array - pred_array) / actual_array)) * 100
                
                return {'mae': mae, 'rmse': rmse, 'mape': mape}
            
            results = {
                'arima_metrics': calculate_metrics(arima_pred.get('forecasts', []), test_data),
                'lstm_metrics': calculate_metrics(lstm_pred.get('forecasts', []), test_data),
                'ensemble_metrics': calculate_metrics(ensemble_pred.get('forecasts', []), test_data),
                'test_size': test_size
            }
            
            return results
            
        except Exception as e:
            return {'error': str(e)}

# Example usage
if __name__ == "__main__":
    # Generate sample data
    np.random.seed(42)
    sample_data = [50 + 10 * np.sin(i/24) + np.random.normal(0, 5) for i in range(336)]  # 2 weeks
    
    ensemble = EnsembleForecaster()
    results = ensemble.predict_air_quality(sample_data, forecast_hours=24)
    
    print("Ensemble Forecasting Results:")
    print(f"Model Type: {results.get('model_type', 'N/A')}")
    print(f"Number of forecasts: {len(results['forecasts'])}")
    print(f"Average confidence: {np.mean(results['confidence_scores']):.3f}")
    print(f"Weights - ARIMA: {results.get('weights', {}).get('arima', 'N/A'):.2f}, LSTM: {results.get('weights', {}).get('lstm', 'N/A'):.2f}")
