"""
Model Performance Evaluation Script
Evaluates ARIMA, LSTM, and Ensemble models against historical data
and compares with baseline methods and research papers
"""
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import sys
import os

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from config.database import db_config
from ml_models.arima_model import ARIMAForecaster
from ml_models.lstm_model import LSTMForecaster
from ml_models.ensemble_forecaster import EnsembleForecaster

def calculate_metrics(y_true, y_pred):
    """Calculate comprehensive accuracy metrics"""
    mae = mean_absolute_error(y_true, y_pred)
    mse = mean_squared_error(y_true, y_pred)
    rmse = np.sqrt(mse)
    mape = np.mean(np.abs((y_true - y_pred) / y_true)) * 100
    r2 = r2_score(y_true, y_pred)
    
    return {
        'MAE': mae,
        'MSE': mse,
        'RMSE': rmse,
        'MAPE': mape,
        'R²': r2
    }

def baseline_persistence(data, horizon):
    """Baseline: Persistence model (tomorrow = today)"""
    predictions = [data[-1]] * horizon
    return np.array(predictions)

def baseline_moving_average(data, horizon, window=24):
    """Baseline: Moving average"""
    ma = np.mean(data[-window:])
    predictions = [ma] * horizon
    return np.array(predictions)

def evaluate_models(location="Hyderabad", test_days=3):
    """Evaluate all models on recent data"""
    print(f"\n{'='*80}")
    print(f"MODEL PERFORMANCE EVALUATION - {location}")
    print(f"{'='*80}\n")
    
    # Get data from database
    db = db_config.connect()
    measurements_collection = db['air_quality_measurements']
    
    # Get last 17 days of data (14 for training, 3 for testing)
    end_date = datetime.now()
    start_date = end_date - timedelta(days=17)
    
    cursor = measurements_collection.find({
        "location": location,
        "timestamp": {"$gte": start_date, "$lte": end_date}
    }).sort("timestamp", 1)
    
    all_data = [doc['aqi'] for doc in cursor]
    
    if len(all_data) < 100:
        print(f"❌ Insufficient data for {location}")
        return
    
    # Split into train and test
    test_hours = test_days * 24
    train_data = all_data[:-test_hours]
    test_data = all_data[-test_hours:]
    
    print(f"Training data: {len(train_data)} hours")
    print(f"Test data: {len(test_data)} hours ({test_days} days)")
    print(f"Test period: Last {test_days} days\n")
    
    results = {}
    
    # 1. Baseline: Persistence Model
    print("1. Evaluating Persistence Model (Baseline)...")
    persistence_pred = baseline_persistence(train_data, test_hours)
    results['Persistence'] = calculate_metrics(np.array(test_data), persistence_pred)
    
    # 2. Baseline: Moving Average
    print("2. Evaluating Moving Average (Baseline)...")
    ma_pred = baseline_moving_average(train_data, test_hours)
    results['Moving Average'] = calculate_metrics(np.array(test_data), ma_pred)
    
    # 3. ARIMA Model
    print("3. Evaluating ARIMA Model...")
    try:
        arima = ARIMAForecaster()
        arima_result = arima.predict_air_quality(train_data, test_hours)
        if 'forecasts' in arima_result and len(arima_result['forecasts']) > 0:
            arima_pred = np.array(arima_result['forecasts'])
            results['ARIMA'] = calculate_metrics(np.array(test_data), arima_pred)
        else:
            print("   ❌ ARIMA failed")
            results['ARIMA'] = None
    except Exception as e:
        print(f"   ❌ ARIMA error: {e}")
        results['ARIMA'] = None
    
    # 4. LSTM Model
    print("4. Evaluating LSTM Model...")
    try:
        lstm = LSTMForecaster()
        lstm_result = lstm.predict_air_quality(train_data, test_hours)
        if 'forecasts' in lstm_result and len(lstm_result['forecasts']) > 0:
            lstm_pred = np.array(lstm_result['forecasts'])
            results['LSTM'] = calculate_metrics(np.array(test_data), lstm_pred)
        else:
            print("   ❌ LSTM failed")
            results['LSTM'] = None
    except Exception as e:
        print(f"   ❌ LSTM error: {e}")
        results['LSTM'] = None
    
    # 5. Ensemble Model
    print("5. Evaluating Ensemble Model...")
    try:
        ensemble = EnsembleForecaster()
        ensemble_result = ensemble.predict_air_quality(train_data, test_hours)
        if 'forecasts' in ensemble_result and len(ensemble_result['forecasts']) > 0:
            ensemble_pred = np.array(ensemble_result['forecasts'])
            results['Ensemble'] = calculate_metrics(np.array(test_data), ensemble_pred)
        else:
            print("   ❌ Ensemble failed")
            results['Ensemble'] = None
    except Exception as e:
        print(f"   ❌ Ensemble error: {e}")
        results['Ensemble'] = None
    
    # Print results
    print(f"\n{'='*80}")
    print("PERFORMANCE METRICS COMPARISON")
    print(f"{'='*80}\n")
    
    print(f"{'Model':<20} {'MAE':<10} {'RMSE':<10} {'MAPE (%)':<12} {'R²':<10}")
    print("-" * 80)
    
    for model_name, metrics in results.items():
        if metrics:
            print(f"{model_name:<20} {metrics['MAE']:<10.2f} {metrics['RMSE']:<10.2f} "
                  f"{metrics['MAPE']:<12.2f} {metrics['R²']:<10.3f}")
        else:
            print(f"{model_name:<20} {'Failed':<10} {'Failed':<10} {'Failed':<12} {'Failed':<10}")
    
    print("\n" + "="*80)
    
    return results

if __name__ == "__main__":
    print("\nAIR QUALITY FORECASTING - MODEL EVALUATION")
    print("Comparing with baseline methods and research benchmarks\n")
    
    # Evaluate for Hyderabad
    results = evaluate_models("Hyderabad", test_days=3)
    
    print("\n✅ Evaluation complete!")
    print("\nNote: These metrics will be compared with published research papers")
    print("in the generated comparison report.")
