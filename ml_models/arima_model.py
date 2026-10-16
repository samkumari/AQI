import numpy as np
import pandas as pd
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.stattools import adfuller
from statsmodels.graphics.tsaplots import plot_acf, plot_pacf
from sklearn.metrics import mean_absolute_error, mean_squared_error
from typing import List, Tuple, Dict
import warnings
warnings.filterwarnings('ignore')

class ARIMAForecaster:
    def __init__(self, order: Tuple[int, int, int] = (2, 1, 2)):
        """
        Initialize ARIMA Forecaster
        Default order (2,1,2) is better for longer-term forecasts (7 days)
        """
        self.order = order
        self.model = None
        self.fitted_model = None
        self.is_trained = False
        
    def check_stationarity(self, timeseries: pd.Series) -> bool:
        """Check if time series is stationary using Augmented Dickey-Fuller test"""
        result = adfuller(timeseries.dropna())
        p_value = result[1]
        return p_value < 0.05  # Stationary if p-value < 0.05
    
    def make_stationary(self, timeseries: pd.Series) -> pd.Series:
        """Make time series stationary through differencing"""
        if self.check_stationarity(timeseries):
            return timeseries
        
        # First differencing
        diff_series = timeseries.diff().dropna()
        if self.check_stationarity(diff_series):
            return diff_series
        
        # Second differencing if needed
        diff2_series = diff_series.diff().dropna()
        return diff2_series
    
    def find_optimal_order(self, timeseries: pd.Series, max_p: int = 2, max_d: int = 1, max_q: int = 2) -> Tuple[int, int, int]:
        """Find optimal ARIMA order using AIC criterion (optimized for speed)"""
        best_aic = float('inf')
        best_order = (1, 1, 1)
        
        for p in range(max_p + 1):
            for d in range(max_d + 1):
                for q in range(max_q + 1):
                    try:
                        model = ARIMA(timeseries, order=(p, d, q))
                        fitted_model = model.fit()
                        aic = fitted_model.aic
                        
                        if aic < best_aic:
                            best_aic = aic
                            best_order = (p, d, q)
                    except:
                        continue
        
        return best_order
    
    def train(self, data: pd.Series, auto_order: bool = True) -> Dict:
        """Train ARIMA model on historical data"""
        try:
            # Find optimal order if requested
            if auto_order:
                self.order = self.find_optimal_order(data)
                print(f"Optimal ARIMA order found: {self.order}")
            
            # Fit the model
            self.model = ARIMA(data, order=self.order)
            self.fitted_model = self.model.fit()
            self.is_trained = True
            
            # Calculate training metrics
            fitted_values = np.asarray(self.fitted_model.fittedvalues)
            actual_values = np.asarray(data)
            if self.order[1] > 0:
                fitted_values = fitted_values[1:]
                actual_values = actual_values[1:]
            sample_count = min(len(actual_values), len(fitted_values))
            actual_values = actual_values[-sample_count:]
            fitted_values = fitted_values[-sample_count:]
            mae = mean_absolute_error(actual_values, fitted_values)
            mse = mean_squared_error(actual_values, fitted_values)
            rmse = np.sqrt(mse)
            
            training_results = {
                'order': self.order,
                'aic': self.fitted_model.aic,
                'bic': self.fitted_model.bic,
                'mae': mae,
                'mse': mse,
                'rmse': rmse,
                'log_likelihood': self.fitted_model.llf
            }
            
            print(f"ARIMA model trained successfully. AIC: {self.fitted_model.aic:.2f}")
            return training_results
            
        except Exception as e:
            print(f"Error training ARIMA model: {e}")
            return {}
    
    def forecast(self, steps: int = 24) -> Tuple[np.ndarray, np.ndarray]:
        """Generate forecasts for specified number of steps"""
        if not self.is_trained:
            raise ValueError("Model must be trained before forecasting")
        
        try:
            forecast_result = self.fitted_model.forecast(steps=steps)
            confidence_intervals = self.fitted_model.get_forecast(steps=steps).conf_int()
            
            forecasts = forecast_result.values if hasattr(forecast_result, 'values') else forecast_result
            conf_int = confidence_intervals.values if hasattr(confidence_intervals, 'values') else confidence_intervals
            
            return forecasts, conf_int
            
        except Exception as e:
            print(f"Error generating forecasts: {e}")
            return np.array([]), np.array([])
    
    def predict_air_quality(self, historical_data: List[float], forecast_hours: int = 24) -> Dict:
        """Predict air quality for next N hours (supports up to 168 hours / 7 days)"""
        try:
            # Validate forecast horizon
            if forecast_hours > 168:
                return {
                    'model_type': 'ARIMA',
                    'error': 'Forecast horizon cannot exceed 168 hours (7 days)',
                    'forecasts': [],
                    'confidence_scores': []
                }
            
            # Validate sufficient historical data
            # For 7-day forecasts, we need at least 14 days of hourly data
            min_required = max(48, forecast_hours * 2)  # At least 2x the forecast horizon
            if len(historical_data) < min_required:
                return {
                    'model_type': 'ARIMA',
                    'error': f'Insufficient historical data. Need at least {min_required} hours of data for {forecast_hours}-hour forecast',
                    'forecasts': [],
                    'confidence_scores': []
                }
            
            # Convert to pandas Series with datetime index
            dates = pd.date_range(start='2024-01-01', periods=len(historical_data), freq='H')
            ts_data = pd.Series(historical_data, index=dates)
            
            # Train model
            training_results = self.train(ts_data)
            
            # Generate forecasts
            forecasts, conf_intervals = self.forecast(forecast_hours)
            
            # Calculate confidence scores based on confidence intervals
            # Confidence decreases for longer-term forecasts
            confidence_scores = []
            for i in range(len(forecasts)):
                if len(conf_intervals) > i:
                    lower_bound = conf_intervals[i][0]
                    upper_bound = conf_intervals[i][1]
                    interval_width = upper_bound - lower_bound
                    # Normalize confidence (smaller interval = higher confidence)
                    base_confidence = max(0, min(1, 1 - (interval_width / (2 * abs(forecasts[i]) + 1))))
                    
                    # Apply decay factor for longer-term predictions
                    # Confidence decreases gradually over time
                    decay_factor = 1.0 - (i / (forecast_hours * 2))  # Gradual decay
                    confidence = base_confidence * max(0.3, decay_factor)  # Minimum 30% confidence
                    confidence_scores.append(confidence)
                else:
                    # Default confidence with decay
                    decay_factor = 1.0 - (i / (forecast_hours * 2))
                    confidence_scores.append(max(0.3, 0.5 * decay_factor))
            
            return {
                'model_type': 'ARIMA',
                'order': self.order,
                'forecasts': forecasts.tolist(),
                'confidence_intervals': conf_intervals.tolist() if len(conf_intervals) > 0 else [],
                'confidence_scores': confidence_scores,
                'training_metrics': training_results,
                'forecast_horizon': forecast_hours
            }
            
        except Exception as e:
            print(f"Error in air quality prediction: {e}")
            return {
                'model_type': 'ARIMA',
                'error': str(e),
                'forecasts': [],
                'confidence_scores': []
            }

# Example usage and testing
if __name__ == "__main__":
    # Generate sample data for testing
    np.random.seed(42)
    sample_data = [50 + 10 * np.sin(i/24) + np.random.normal(0, 5) for i in range(168)]  # 1 week of hourly data
    
    forecaster = ARIMAForecaster()
    results = forecaster.predict_air_quality(sample_data, forecast_hours=24)
    
    print("ARIMA Forecasting Results:")
    print(f"Model Order: {results.get('order', 'N/A')}")
    print(f"Number of forecasts: {len(results['forecasts'])}")
    print(f"Average confidence: {np.mean(results['confidence_scores']):.3f}")
