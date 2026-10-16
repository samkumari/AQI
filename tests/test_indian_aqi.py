import unittest

from models.air_quality_models import assess_health_risk, calculate_aqi
from services.health_risk_service import health_risk_service


class IndianAqiTests(unittest.TestCase):
    def test_cpcb_breakpoints_select_the_highest_valid_subindex(self):
        aqi = calculate_aqi(35, 45, 20, 20, 0.5, 30)
        self.assertEqual(aqi, 58)

    def test_aqi_is_not_reported_without_three_pollutants_and_particulate_matter(self):
        self.assertIsNone(calculate_aqi(35, 45, None, None, None, None))
        self.assertIsNone(calculate_aqi(None, None, 20, 20, 0.5, 30))

    def test_health_categories_follow_cpcb_india_bands(self):
        self.assertEqual(assess_health_risk(50).risk_level, "Good")
        self.assertEqual(assess_health_risk(51).risk_level, "Satisfactory")
        self.assertEqual(assess_health_risk(101).risk_level, "Moderate")
        self.assertEqual(assess_health_risk(201).risk_level, "Poor")
        self.assertEqual(assess_health_risk(301).risk_level, "Very Poor")
        self.assertEqual(assess_health_risk(401).risk_level, "Severe")

    def test_detailed_pollutant_subindices_use_cpcb_breakpoints(self):
        self.assertEqual(health_risk_service.calculate_individual_pollutant_aqi("pm25", 35), 58)
        self.assertEqual(health_risk_service.calculate_individual_pollutant_aqi("co", 0.5), 25)
        self.assertIsNone(health_risk_service.calculate_individual_pollutant_aqi("unknown", 10))

    def test_alert_thresholds_use_indian_categories_and_guidance(self):
        alerts = health_risk_service.generate_health_alert("Delhi", 151, [])
        self.assertEqual(alerts["alerts"][0]["title"], "Moderate Air Quality Advisory")
        self.assertIn("limit prolonged outdoor exertion", alerts["alerts"][0]["message"])


if __name__ == "__main__":
    unittest.main()
