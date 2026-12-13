import os
import unittest
from datetime import date
from unittest.mock import patch

from fastapi.testclient import TestClient

from ds_api import DEFAULT_DATA, app
from forecast import backtest, forecast
from overview import read_overview, summarize


class ForecastTest(unittest.TestCase):
    def test_backtest_only_uses_values_before_target(self):
        result = backtest({"A": [4, 4, 4, 4, 16, 1000]}, 4, 5)
        self.assertEqual(result["moving_average_4w"], {"mae": 12, "wape_pct": 75})
        self.assertEqual(result["naive_1w"], result["moving_average_4w"])

    def test_bundled_workbook_uses_prior_validation_and_dated_forecast(self):
        result = forecast(DEFAULT_DATA)
        self.assertEqual(len(result["rows"]), 16)
        self.assertEqual(result["full_weeks"], 52)
        self.assertEqual(result["data_through"], "2026-08-31")
        self.assertEqual(result["forecast_from"], "2026-09-01")
        self.assertEqual(result["forecast_through"], "2026-09-07")
        self.assertEqual(result["model"], "moving_average_4w")
        self.assertEqual(result["evaluation"]["slots_per_period"], 64)
        self.assertLess(result["evaluation"]["validation_from"], result["evaluation"]["holdout_from"])
        self.assertEqual(sum(row["saran_restock"] > 0 for row in result["rows"]), 4)

    def test_overview_counts_completed_orders_and_excludes_capital(self):
        result = summarize(read_overview(DEFAULT_DATA))
        self.assertEqual(result["orders"], 1241)
        self.assertEqual(result["sales_net"], 348414000)
        self.assertEqual(result["cash_income"], 354942500)
        self.assertEqual(result["sales_net"], sum(channel["amount"] for channel in result["channels"]))

    def test_empty_period_returns_zero(self):
        result = summarize(read_overview(DEFAULT_DATA), date(2027, 1, 1), date(2027, 1, 2))
        for key in ("sales_net", "orders", "units", "cash_income", "cash_expense"):
            self.assertEqual(result[key], 0)


class DsApiTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        config = patch.dict(os.environ, {"DS_SERVICE_KEY": "local-test", "DS_DATASET_PATH": str(DEFAULT_DATA)})
        config.start()
        self.addCleanup(config.stop)

    def test_private_endpoints_require_service_key(self):
        for path in ("/overview", "/predictions"):
            self.assertEqual(self.client.get(path).status_code, 401)

    def test_forecast_marks_bundled_source_as_demo(self):
        result = self.client.get("/predictions", headers={"X-API-Key": "local-test"})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["data_kind"], "demo")
        self.assertEqual(len(result.json()["rows"]), 16)

    def test_filter_dates_and_invalid_range(self):
        headers = {"X-API-Key": "local-test"}
        invalid = self.client.get("/overview?start=2026-08-01&end=2026-07-01", headers=headers)
        self.assertEqual(invalid.status_code, 422)
        valid = self.client.get("/overview?start=2026-08-01&end=2026-08-31", headers=headers)
        self.assertEqual(valid.status_code, 200)
        self.assertEqual(valid.json()["from"], "2026-08-01")
        self.assertGreater(valid.json()["orders"], 0)
        self.assertLess(valid.json()["orders"], 1241)


if __name__ == "__main__":
    unittest.main()
