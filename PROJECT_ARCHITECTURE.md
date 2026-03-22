# Air Quality System - Complete Architecture Overview

## 🏗️ Project Structure

This is a **hybrid full-stack application** combining:
- **Frontend**: Next.js 14.2 + React 18 + TypeScript + Tailwind CSS
- **Backend**: Flask REST API + Python services
- **Database**: MongoDB
- **ML/AI**: TensorFlow, ARIMA, LSTM forecasting models

---

## 📦 BACKEND ARCHITECTURE

### 1. **Core Application** (`app.py`)
**Main Flask application** with 11 REST API endpoints:

#### API Endpoints:
```
GET     /health                              - Health check
GET     /api/locations                       - List all monitored locations
GET     /api/current-air-quality/<location>  - Current AQ for specific location
GET     /api/historical-data/<location>      - Historical AQ data (30 days)
GET     /api/forecast/<location>             - 24-hour AQ forecast
GET     /api/health-risk/<location>          - Health risk assessment
GET     /api/analytics/<location>            - Analytics & trends
GET     /api/model-performance               - ML model performance metrics
GET     /api/health-risk-detailed/<location> - Detailed health assessment
GET     /api/health-trends/<location>        - Health trends over time
GET     /api/health-alerts/<location>        - Health-related alerts
```

**Features**:
- CORS enabled for frontend communication
- Error handling with custom formatters
- Automatic health assessment generation

---

### 2. **Data Models** (`models/air_quality_models.py`)

#### Core Data Classes:
```python
AirQualityMeasurement
├── location: str
├── timestamp: datetime
├── Pollutants:
│   ├── pm25: float (μg/m³)
│   ├── pm10: float (μg/m³)
│   ├── no2: float (μg/m³)
│   ├── so2: float (μg/m³)
│   ├── co: float (mg/m³)
│   └── o3: float (μg/m³)
├── aqi: int (overall Air Quality Index)
└── Weather:
    ├── temperature, humidity, pressure
    ├── wind_speed, wind_direction

WeatherData
├── Temperature, humidity, pressure
├── Wind data (speed & direction)
├── Visibility, UV index

AirQualityPrediction
├── Predicted AQI & pollutants
├── Confidence score
├── Model used (ARIMA/LSTM)
└── Timestamp

HealthRiskAssessment
├── Risk level: Good, Moderate, Unhealthy...
├── Health recommendations
├── Sensitive group warnings
└── Activity recommendations
```

---

### 3. **Database Layer** (`config/database.py`)

```python
DatabaseConfig
├── MongoDB connection (URI from env)
├── Database: air_quality_db
├── Collections:
│   ├── measurements (current & historical data)
│   ├── locations (city coordinates)
│   ├── predictions (forecast results)
│   ├── health_assessments
│   └── alerts

Methods:
├── connect()              - Establish DB connection
├── get_collection()       - Access specific collection
└── close_connection()     - Clean shutdown
```

---

### 4. **External API Integration** (`services/openweather_service.py`)

**OpenWeather Integration**:
```python
OpenWeatherService
├── API Endpoints:
│   ├── /data/2.5/air_pollution/current    - Current pollution
│   └── /data/2.5/weather                  - Current weather
│
├── Data Retrieval:
│   ├── get_current_air_quality()          - Real-time data
│   ├── get_historical_air_quality()       - Historical data
│   └── get_forecast()                     - Weather forecast
│
├── Data Processing:
│   ├── Unit conversion (mg/m³, μg/m³)
│   ├── AQI calculation
│   └── Measurement storage
│
└── Storage:
    └── store_measurement() - Save to MongoDB
```

---

### 5. **Health Risk Assessment** (`services/health_risk_service.py`)

```python
HealthRiskService
├── Risk Thresholds (by pollutant):
│   ├── PM2.5: Good/Moderate/Unhealthy ranges
│   ├── PM10:  Multiple threshold levels
│   ├── NO2:   Nitrogen dioxide ranges
│   └── O3:    Ozone concentration levels
│
├── Methods:
│   ├── calculate_individual_pollutant_aqi() - Per-pollutant calculation
│   ├── get_detailed_health_assessment()     - Comprehensive assessment
│   ├── identify_sensitive_groups()          - At-risk populations
│   └── get_health_recommendations()         - Personalized advice
│
├── Risk Levels:
│   ├── Good (AQI 0-50)
│   ├── Moderate (51-100)
│   ├── Unhealthy for Sensitive Groups (101-150)
│   ├── Unhealthy (151-200)
│   ├── Very Unhealthy (201-300)
│   └── Hazardous (301+)
│
└── Outputs:
    ├── Health recommendations
    ├── Sensitive group warnings
    └── Activity restrictions
```

---

### 6. **Data Collection Service** (`services/data_collector.py`)

```python
DataCollector
├── Monitored Locations:
│   ├── New York (40.7128, -74.0060)
│   ├── Los Angeles (34.0522, -118.2437)
│   └── Chicago (41.8781, -87.6298)
│
├── Scheduled Tasks:
│   ├── collect_current_data()      - Real-time updates
│   ├── collect_historical_data()   - 30-day history
│   └── schedule_periodic_collection()
│
└── Features:
    ├── Error handling & retry logic
    ├── Batch processing
    └── Database storage
```

---

### 7. **ML/AI Models** (`ml_models/`)

#### **A. ARIMA Forecaster** (`arima_model.py`)
```python
ARIMAForecaster
├── Configuration:
│   └── Order (p, d, q): (1, 1, 1)
│
├── Methods:
│   ├── check_stationarity()      - ADF test
│   ├── make_stationary()         - Differencing
│   ├── find_optimal_order()      - AIC criterion
│   ├── train()                   - Model fitting
│   └── predict_air_quality()     - Forecast (24 hours)
│
├── Capabilities:
│   ├── Trend analysis
│   ├── Seasonal patterns
│   └── Confidence intervals
│
└── Output:
    ├── Forecasted AQI values
    ├── Confidence scores
    └── Error metrics (MAE, RMSE)
```

#### **B. LSTM Forecaster** (`lstm_model.py`)
```python
LSTMForecaster
├── Architecture:
│   ├── Input layer
│   ├── LSTM cells (128 units)
│   ├── Dropout layers
│   ├── Dense layers
│   └── Output layer
│
├── Methods:
│   ├── prepare_sequences()   - Data preprocessing
│   ├── train()              - Neural network training
│   └── predict_air_quality() - Deep learning forecast
│
├── Capabilities:
│   ├── Non-linear patterns
│   ├── Complex dependencies
│   └── Long-term sequences
│
└── Output:
    ├── Neural network predictions
    ├── Confidence scores
    └── Loss metrics
```

#### **C. Ensemble Forecaster** (`ensemble_forecaster.py`)
```python
EnsembleForecaster
├── Configuration:
│   ├── ARIMA Weight: 40%
│   └── LSTM Weight: 60%
│
├── Prediction Process:
│   ├── Get ARIMA forecast
│   ├── Get LSTM forecast
│   ├── Weighted combination
│   └── Confidence aggregation
│
├── Fallback Logic:
│   ├── Use LSTM if ARIMA fails
│   ├── Use ARIMA if LSTM fails
│   └── Error handling
│
└── Output:
    ├── Ensemble predictions (24h)
    ├── Combined confidence scores
    └── Model type indicator
```

---

### 8. **Utilities** (`utils/api_helpers.py`)

```python
Utility Functions
├── format_api_response()         - Standard response format
├── handle_api_error()            - Error formatting
├── validate_coordinates()        - Coordinate validation
├── calculate_aqi()               - AQI computation
└── Additional helpers
```

---

## 🎨 FRONTEND ARCHITECTURE

### 1. **Main Layout** (`app/layout.tsx`)
- Root component with theming
- Theme provider integration
- Global styles & fonts

### 2. **Main Dashboard** (`app/page.tsx`)
```typescript
AirQualityDashboard
├── State Management:
│   ├── selectedLocation (current city)
│   ├── selectedCoordinates (lat/lon)
│   ├── isAuthenticated (auth state)
│   └── showMapSelector (map toggle)
│
├── Hooks:
│   ├── useAirQuality()        - Fetch AQ data
│   ├── useRealtimeAlerts()    - Get alerts
│   └── Custom hooks
│
└── UI Tabs:
    ├── Dashboard
    ├── Forecast
    ├── Health Risk
    ├── Analytics
    └── Alerts
```

### 3. **Core Components** (`components/`)

#### **Data Display Components**:
```
air-quality-chart.tsx
├── Recharts visualization
├── Time series data
└── Interactive legend

forecast-chart.tsx
├── 24-hour forecast display
├── Multiple pollutants
└── Confidence indicators

pollutant-pie-chart.tsx
├── Pollutant breakdown
├── PM2.5, PM10, NO2, etc.
└── Percentage distribution

aqi-comparison-bar.tsx
├── Location comparison
├── Bar chart visualization
└── Ranking display

trend-heatmap.tsx
├── 7-day trend analysis
├── Color-coded intensity
└── Time-based patterns
```

#### **Information Panels**:
```
health-risk-panel.tsx
├── Risk assessment display
├── Color-coded risk levels
├── Recommendations

health-risk-gauge.tsx
├── Circular gauge visualization
├── Real-time AQI display
└── Risk level indicator

health-alerts.tsx
├── Alert notifications
├── Priority ordering
└── Action buttons

metrics-grid.tsx
├── Key metrics display
├── Temperature, Humidity
├── Wind, Pressure, Visibility
```

#### **Interactive Components**:
```
location-selector.tsx
├── Dropdown selection
├── City options
└── Coordinate lookup

map-location-selector.tsx
├── Interactive map
├── Marker placement
└── Custom location selection

realtime-dashboard.tsx
├── Live data updates
├── WebSocket integration (optional)
└── Connection status
```

#### **UI System** (`components/ui/`)
- Radix UI components (30+ components):
  - Accordion, Alert, Avatar, Badge, Buttons
  - Cards, Dialogs, Dropdowns, Forms
  - Input, Label, Menubar, Navigation
  - Pagination, Popover, Progress, Radio
  - Select, Slider, Switch, Tabs, Textarea
  - Toggle, Tooltip, Toast notifications
  - And more...

### 4. **Custom Hooks** (`hooks/`)

```typescript
use-air-quality.ts
├── Fetches current/historical data
├── Auto-refresh functionality
├── Error handling
└── Connection status

use-realtime-alerts.ts
├── Alert subscription
├── Unread count tracking
├── Mark as read functionality

use-toast.ts
├── Toast notifications
├── Success/error messages

use-mobile.ts
├── Responsive design detection
└── Mobile-specific behavior
```

### 5. **Styling** (`styles/`, `tailwindcss`)
- Tailwind CSS configuration
- Custom theme variables
- Animation utilities
- Responsive breakpoints

---

## 🔌 API Routes Structure

### Frontend Next.js Routes:
```
/                    - Dashboard (main page)
/login              - Login page
/signup             - Signup page
/api/*              - Next.js API routes
```

### Backend Flask Routes:
```
/health                              GET
/api/locations                        GET
/api/current-air-quality/<location>  GET
/api/historical-data/<location>      GET
/api/forecast/<location>             GET
/api/health-risk/<location>          GET
/api/analytics/<location>            GET
/api/model-performance               GET
/api/health-risk-detailed/<location> GET
/api/health-trends/<location>        GET
/api/health-alerts/<location>        GET
```

---

## 🗄️ Database Schema (MongoDB)

### Collections:

```javascript
// locations
{
  city_name: string,
  coordinates: { lat: number, lon: number },
  country: string,
  population: number
}

// measurements
{
  location: string,
  timestamp: datetime,
  pm25: number,
  pm10: number,
  no2: number,
  so2: number,
  co: number,
  o3: number,
  aqi: number,
  temperature: number,
  humidity: number,
  wind_speed: number,
  wind_direction: number,
  pressure: number
}

// predictions
{
  location: string,
  prediction_date: datetime,
  predicted_aqi: number,
  predicted_pm25: number,
  predicted_pm10: number,
  confidence_score: number,
  model_used: string,
  created_at: datetime
}

// health_assessments
{
  location: string,
  timestamp: datetime,
  aqi: number,
  risk_level: string,
  recommendations: [string],
  sensitive_groups_warning: string,
  outdoor_activity_recommendation: string
}

// alerts
{
  location: string,
  timestamp: datetime,
  severity: string,
  message: string,
  read: boolean
}
```

---

## 📊 Data Flow

```
OpenWeather API
    ↓
OpenWeatherService (fetch & process)
    ↓
Data Storage (MongoDB)
    ↓
┌─── Historical Analysis
├─── ML Models (ARIMA/LSTM/Ensemble)
├─── Health Risk Assessment
└─── Real-time Updates
    ↓
Flask REST API
    ↓
Frontend Components
    ↓
User Dashboard/Visualizations
```

---

## 🛠️ Technology Stack

### Backend:
- **Framework**: Flask 2.0.3
- **Database**: MongoDB 3.12
- **APIs**: OpenWeather API integration
- **ML Libraries**: 
  - TensorFlow 2.7.0 (LSTM)
  - scikit-learn 1.0.2
  - statsmodels 0.13.2 (ARIMA)
- **Data Processing**: pandas, numpy
- **Scheduling**: schedule 1.2.2
- **Utilities**: requests, python-dotenv

### Frontend:
- **Framework**: Next.js 14.2.16
- **UI**: React 18
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4.1, PostCSS
- **UI Library**: Radix UI
- **Charts**: Recharts
- **Forms**: React Hook Form with Zod validation
- **Utilities**: clsx, date-fns, lucide-react icons

---

## 🚀 Running the Application

**Terminal 1 - Backend (Flask)**:
```bash
cd "c:\M\air-quality-system (1)"
python app.py
```
Runs on: `http://localhost:5000`

**Terminal 2 - Frontend (Next.js)**:
```bash
cd "c:\M\air-quality-system (1)"
pnpm dev
```
Runs on: `http://localhost:3000`

---

## 🔑 Environment Variables (`.env`)

```
OPENWEATHER_API_KEY=your_api_key_here
MONGODB_URI=mongodb://localhost:27017/
DATABASE_NAME=air_quality_db
FLASK_ENV=development
FLASK_DEBUG=1
NEXT_PUBLIC_API_URL=http://localhost:5000
```

---

## 📈 Key Features

✅ Real-time air quality monitoring
✅ ML-based forecasting (24-hour predictions)
✅ Health risk assessment with recommendations
✅ Interactive data visualizations
✅ Multi-location tracking
✅ Historical data analysis
✅ Responsive design (desktop/mobile)
✅ Alert notifications
✅ Trend analysis
✅ Model performance metrics

---

## 🔄 Monitoring Locations

- **New York**: 40.7128°N, 74.0060°W
- **Los Angeles**: 34.0522°N, 118.2437°W
- **Chicago**: 41.8781°N, 87.6298°W
