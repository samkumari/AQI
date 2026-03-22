#!/bin/bash

# Start Air Quality Forecasting Services

echo "Starting Air Quality Forecasting System..."

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install dependencies
echo "Installing dependencies..."
pip install -r requirements.txt

# Set environment variables (you'll need to set these)
export OPENWEATHER_API_KEY="your_openweather_api_key_here"
export MONGODB_URI="mongodb://localhost:27017/"

# Initialize database
echo "Setting up database..."
python scripts/setup_database.py

# Start data collection in background
echo "Starting data collection service..."
python run_data_collection.py &
DATA_COLLECTOR_PID=$!

# Start Flask API
echo "Starting Flask API server..."
python app.py &
FLASK_PID=$!

echo "Services started!"
echo "Flask API: http://localhost:5000"
echo "Data Collector PID: $DATA_COLLECTOR_PID"
echo "Flask PID: $FLASK_PID"

# Wait for user input to stop services
read -p "Press Enter to stop all services..."

# Stop services
kill $DATA_COLLECTOR_PID
kill $FLASK_PID

echo "All services stopped."
