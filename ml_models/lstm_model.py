import numpy as np
import pandas as pd
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout
from tensorflow.keras.optimizers import Adam
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics import mean_absolute_error, mean_squared_error
from typing import List, Tuple, Dict
import tensorflow as tf

# Set random seeds for reproducibility
tf.random.set_seed(42)
np.random.seed(42)

class LSTMForecaster:
    def __init__(self, sequence_length: int = 24, lstm_units: int = 32, dropout_rate: float = 0.2):
        """
        Initialize LSTM Forecaster (optimized for speed)
        Reduced sequence_length to 24 and lstm_units to 32 for faster training
        """
        self.sequence_length = sequence_length
        self.lstm_units = lstm_units
        self.dropout_rate = dropout_rate
        self.model = None
        self.scaler = MinMaxScaler()
        self.is_trained = False
        
    def create_sequences(self, data: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """Create sequences for LSTM training"""
        X, y = [], []
        for i in range(self.sequence_length, len(data)):
            X.append(data[i-self.sequence_length:i])
            y.append(data[i])
        return np.array(X), np.array(y)
    
    def build_model(self, input_shape: Tuple[int, int]) -> Sequential:
        """Build LSTM model architecture"""
        model = Sequential([
            LSTM(self.lstm_units, return_sequences=True, input_shape=input_shape),
            Dropout(self.dropout_rate),
            LSTM(self.lstm_units, return_sequences=True),
            Dropout(self.dropout_rate),
            LSTM(self.lstm_units),
            Dropout(self.dropout_rate),
            Dense(25),
            Dense(1)
        ])
        
        model.compile(
            optimizer=Adam(learning_rate=0.001),
            loss='mse',
            metrics=['mae']
        )
        
        return model
    
    def train(self, data: List[float], validation_split: float = 0.2, epochs: int = 30, batch_size: int = 32) -> Dict:
        """Train LSTM model on historical data (optimized for speed)"""
        try:
            # Convert to numpy array and reshape
            data_array = np.array(data).reshape(-1, 1)
            
            # Scale the data
            scaled_data = self.scaler.fit_transform(data_array)
            
            # Create sequences
            X, y = self.create_sequences(scaled_data.flatten())
            
            if len(X) == 0:
                raise ValueError(f"Not enough data to create sequences. Need at least {self.sequence_length + 1} data points.")
            
            # Reshape X for LSTM input
            X = X.reshape((X.shape[0], X.shape[1], 1))
            
            # Build model
            self.model = self.build_model((X.shape[1], 1))
            
            # Add early stopping for better generalization
            from tensorflow.keras.callbacks import EarlyStopping
            early_stop = EarlyStopping(monitor='val_loss', patience=10, restore_best_weights=True)
            
            # Train model with early stopping
            history = self.model.fit(
                X, y,
                epochs=epochs,
                batch_size=batch_size,
                validation_split=validation_split,
                verbose=0,
                shuffle=False,  # Important for time series
                callbacks=[early_stop]
            )
            
            self.is_trained = True
            
            # Calculate training metrics
            train_predictions = self.model.predict(X, verbose=0)
            train_predictions_scaled = self.scaler.inverse_transform(train_predictions)
            y_actual_scaled = self.scaler.inverse_transform(y.reshape(-1, 1))
            
            mae = mean_absolute_error(y_actual_scaled, train_predictions_scaled)
            mse = mean_squared_error(y_actual_scaled, train_predictions_scaled)
            rmse = np.sqrt(mse)
            
            training_results = {
                'final_loss': history.history['loss'][-1],
                'final_val_loss': history.history['val_loss'][-1] if 'val_loss' in history.history else None,
                'mae': mae,
                'mse': mse,
                'rmse': rmse,
                'epochs_trained': len(history.history['loss']),
                'sequence_length': self.sequence_length,
                'lstm_units': self.lstm_units
            }
            
            print(f"LSTM model trained successfully. Final loss: {training_results['final_loss']:.4f}")
            return training_results
            
        except Exception as e:
            print(f"Error training LSTM model: {e}")
            return {'error': str(e)}
    
    def forecast(self, last_sequence: np.ndarray, steps: int = 24) -> Tuple[np.ndarray, np.ndarray]:
        """Generate forecasts for specified number of steps"""
        if not self.is_trained:
            raise ValueError("Model must be trained before forecasting")
        
        try:
            # Scale the last sequence
            last_sequence_scaled = self.scaler.transform(last_sequence.reshape(-1, 1)).flatten()
            
            forecasts = []
            current_sequence = last_sequence_scaled[-self.sequence_length:].copy()
            
            for _ in range(steps):
                # Reshape for prediction
                input_seq = current_sequence.reshape(1, self.sequence_length, 1)
                
                # Predict next value
                next_pred = self.model.predict(input_seq, verbose=0)[0, 0]
                forecasts.append(next_pred)
                
                # Update sequence for next prediction
                current_sequence = np.append(current_sequence[1:], next_pred)
            
            # Inverse transform forecasts
            forecasts_array = np.array(forecasts).reshape(-1, 1)
            forecasts_scaled = self.scaler.inverse_transform(forecasts_array).flatten()
            
            # Calculate confidence intervals (simplified approach)
            # In practice, you might use Monte Carlo dropout or ensemble methods
            std_dev = np.std(last_sequence) * 0.1  # Simple heuristic
            confidence_intervals = np.column_stack([
                forecasts_scaled - 1.96 * std_dev,
                forecasts_scaled + 1.96 * std_dev
            ])
            
            return forecasts_scaled, confidence_intervals
            
        except Exception as e:
            print(f"Error generating forecasts: {e}")
            return np.array([]), np.array([])
    
    def predict_air_quality(self, historical_data: List[float], forecast_hours: int = 24) -> Dict:
        """Predict air quality for next N hours (supports up to 168 hours / 7 days)"""
        try:
            # Validate forecast horizon
            if forecast_hours > 168:
                return {
                    'model_type': 'LSTM',
                    'error': 'Forecast horizon cannot exceed 168 hours (7 days)',
                    'forecasts': [],
                    'confidence_scores': []
                }
            
            # Validate sufficient historical data
            min_required = max(self.sequence_length * 3, 72)  # At least 3x sequence length or 72 hours
            if len(historical_data) < min_required:
                return {
                    'model_type': 'LSTM',
                    'error': f'Insufficient historical data. Need at least {min_required} hours of data for LSTM prediction',
                    'forecasts': [],
                    'confidence_scores': []
                }
            
            # Train model
            training_results = self.train(historical_data)
            
            if 'error' in training_results:
                return {
                    'model_type': 'LSTM',
                    'error': training_results['error'],
                    'forecasts': [],
                    'confidence_scores': []
                }
            
            # Generate forecasts
            historical_array = np.array(historical_data)
            forecasts, conf_intervals = self.forecast(historical_array, forecast_hours)
            
            # Calculate confidence scores with decay for longer-term predictions
            confidence_scores = []
            for i in range(len(forecasts)):
                if len(conf_intervals) > i:
                    interval_width = conf_intervals[i][1] - conf_intervals[i][0]
                    # Normalize confidence (smaller interval = higher confidence)
                    base_confidence = max(0, min(1, 1 - (interval_width / (2 * abs(forecasts[i]) + 1))))
                    
                    # Apply decay factor for longer-term predictions
                    decay_factor = 1.0 - (i / (forecast_hours * 2.5))  # Gradual decay
                    confidence = base_confidence * max(0.4, decay_factor)  # Minimum 40% confidence
                    confidence_scores.append(confidence)
                else:
                    # Default confidence with decay
                    decay_factor = 1.0 - (i / (forecast_hours * 2.5))
                    confidence_scores.append(max(0.4, 0.7 * decay_factor))  # LSTM generally more confident
            
            return {
                'model_type': 'LSTM',
                'forecasts': forecasts.tolist(),
                'confidence_intervals': conf_intervals.tolist() if len(conf_intervals) > 0 else [],
                'confidence_scores': confidence_scores,
                'training_metrics': training_results,
                'forecast_horizon': forecast_hours,
                'sequence_length': self.sequence_length
            }
            
        except Exception as e:
            print(f"Error in LSTM air quality prediction: {e}")
            return {
                'model_type': 'LSTM',
                'error': str(e),
                'forecasts': [],
                'confidence_scores': []
            }

# Example usage and testing
if __name__ == "__main__":
    # Generate sample data for testing
    np.random.seed(42)
    sample_data = [50 + 10 * np.sin(i/24) + np.random.normal(0, 5) for i in range(168)]  # 1 week of hourly data
    
    forecaster = LSTMForecaster(sequence_length=24, lstm_units=50)
    results = forecaster.predict_air_quality(sample_data, forecast_hours=24)
    
    print("LSTM Forecasting Results:")
    print(f"Model Type: {results.get('model_type', 'N/A')}")
    print(f"Number of forecasts: {len(results['forecasts'])}")
    print(f"Average confidence: {np.mean(results['confidence_scores']):.3f}")
    if 'training_metrics' in results:
        print(f"Training RMSE: {results['training_metrics'].get('rmse', 'N/A'):.3f}")
