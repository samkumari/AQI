import unittest
from datetime import datetime, timedelta
from unittest.mock import patch

from services.openmeteo_service import (
    _parse_historical_measurements,
    fetch_openmeteo_forecast,
    fetch_openmeteo_historical,
)


class HistoricalMeasurementParsingTests(unittest.TestCase):
    def test_calculates_cpcb_method_aqi_and_preserves_zero_readings(self):
        city = {"name": "Hyderabad"}
        aq_hourly = {
            "time": ["2026-10-13T%02d:00" % hour for hour in range(24)],
            "pm2_5": [0] * 24,
            "pm10": [0] * 24,
            "carbon_monoxide": [0] * 24,
            "nitrogen_dioxide": [0] * 24,
            "sulphur_dioxide": [0] * 24,
            "ozone": [0] * 24,
        }

        measurements = _parse_historical_measurements(city, aq_hourly, {})

        self.assertEqual(len(measurements), 9)
        self.assertEqual(measurements[-1]["aqi"], 0)
        self.assertEqual(measurements[-1]["pm25"], 0)
        self.assertEqual(measurements[-1]["co"], 0)
        self.assertEqual(measurements[-1]["data_source"], "Open-Meteo CAMS model estimate")
        self.assertEqual(measurements[-1]["aqi_standard"], "CPCB India AQI calculation method")

    def test_skips_rows_when_three_pollutant_indices_are_not_available(self):
        city = {"name": "Hyderabad"}
        aq_hourly = {
            "time": ["2026-10-13T%02d:00" % hour for hour in range(24)],
            "pm2_5": [12.5] * 24,
            "pm10": [20.0] * 24,
        }

        measurements = _parse_historical_measurements(city, aq_hourly, {})

        self.assertEqual(measurements, [])


class OpenMeteoForecastTests(unittest.TestCase):
    @patch("services.openmeteo_service._request_json")
    def test_returns_only_cpcb_method_forecasts_within_requested_horizon(self, request_json):
        now = datetime.utcnow()
        first_hour = now.replace(minute=0, second=0, microsecond=0) - timedelta(hours=23)
        times = [
            (first_hour + timedelta(hours=index)).strftime("%Y-%m-%dT%H:%M")
            for index in range(97)
        ]
        request_json.return_value = {
            "hourly": {
                "time": times,
                "pm2_5": [20] * len(times),
                "pm10": [40] * len(times),
                "carbon_monoxide": [500] * len(times),
                "nitrogen_dioxide": [20] * len(times),
                "sulphur_dioxide": [10] * len(times),
                "ozone": [30] * len(times),
            }
        }

        forecasts = fetch_openmeteo_forecast(
            {"name": "Delhi", "lat": 28.6, "lon": 77.2},
            hours=24,
        )

        self.assertTrue(forecasts)
        self.assertTrue(all(now < item["timestamp"] <= now + timedelta(hours=24) for item in forecasts))
        self.assertTrue(all(item["data_quality"] == "model_estimate" for item in forecasts))
        self.assertEqual(request_json.call_args[0][0], "https://air-quality-api.open-meteo.com/v1/air-quality")

    @patch("services.openmeteo_service._request_json")
    def test_historical_seed_excludes_future_hours(self, request_json):
        now = datetime.utcnow()
        first_hour = now.replace(minute=0, second=0, microsecond=0) - timedelta(hours=23)
        times = [
            (first_hour + timedelta(hours=index)).strftime("%Y-%m-%dT%H:%M")
            for index in range(48)
        ]
        request_json.side_effect = [
            {
                "hourly": {
                    "time": times,
                    "pm2_5": [20] * len(times),
                    "pm10": [40] * len(times),
                    "carbon_monoxide": [500] * len(times),
                    "nitrogen_dioxide": [20] * len(times),
                    "sulphur_dioxide": [10] * len(times),
                    "ozone": [30] * len(times),
                }
            },
            {"hourly": {}},
        ]

        measurements = fetch_openmeteo_historical(
            {"name": "Delhi", "lat": 28.6, "lon": 77.2},
            days=1,
        )

        self.assertTrue(measurements)
        self.assertTrue(all(item["timestamp"] <= datetime.utcnow() for item in measurements))


if __name__ == "__main__":
    unittest.main()
