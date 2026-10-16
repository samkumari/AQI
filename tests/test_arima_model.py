import unittest

import numpy as np
import pandas as pd

from ml_models.arima_model import ARIMAForecaster


class ARIMAForecasterTests(unittest.TestCase):
    def test_training_metrics_align_differenced_fitted_values(self):
        values = pd.Series(
            50 + 10 * np.sin(np.arange(73) / 24.0) + np.arange(73) * 0.1,
            index=pd.date_range("2026-10-11", periods=73, freq="H"),
        )
        forecaster = ARIMAForecaster(order=(1, 1, 1))

        metrics = forecaster.train(values, auto_order=False)

        self.assertTrue(forecaster.is_trained)
        self.assertGreaterEqual(metrics["mae"], 0)
        self.assertGreaterEqual(metrics["rmse"], 0)


if __name__ == "__main__":
    unittest.main()
