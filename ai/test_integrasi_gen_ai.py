import io
import json
import os
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from fastapi.testclient import TestClient

from api import app
from siapkan_katalog import convert


class IntegrasiGenAITest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.env = patch.dict(os.environ, {
            "AI_SERVICE_KEY": "uji-integrasi",
            "AI_GENERATION_URL": "https://provider.example/chat/completions",
            "AI_GENERATION_KEY": "uji-provider",
            "AI_GENERATION_MODEL": "model-uji",
        })
        self.env.start()
        self.addCleanup(self.env.stop)
        self.headers = {"X-API-Key": "uji-integrasi"}

    def ask(self, text):
        result = self.client.post("/chat", json={"message": text}, headers=self.headers)
        self.assertEqual(result.status_code, 200, result.text)
        return result.json()

    def test_provider_receives_only_the_selected_reference(self):
        def completion(request, timeout):
            self.assertEqual(timeout, 5)
            payload = json.loads(request.data)
            self.assertEqual(payload["response_format"], {"type": "json_object"})
            messages = payload["messages"]
            self.assertNotIn("saya Rani", json.dumps(messages))
            facts = json.loads(messages[-1]["content"])["facts"]
            self.assertIn("Bekasi", facts[0]["text"])
            plan = {"opening": "ramah", "fact_ids": [0], "as_list": False}
            body = {"choices": [{"message": {"content": json.dumps(plan)}}]}
            return io.BytesIO(json.dumps(body).encode())

        with patch("knowledge.urlopen", side_effect=completion):
            result = self.ask("Toko Roemah Craft di kota mana? saya Rani")
        self.assertEqual(result["response_mode"], "generated")
        self.assertIn("Bekasi", result["response"])

    def test_provider_failure_preserves_the_catalog_answer(self):
        quota = HTTPError("https://provider.example", 429, "quota", None, None)
        for failure in (quota, TimeoutError()):
            with self.subTest(failure=type(failure).__name__), patch("knowledge.urlopen", side_effect=failure):
                result = self.ask("Berapa harga buket snack varian 2?")
                self.assertEqual(result["response_mode"], "reference")
                self.assertIn("katalog simulasi", result["response"])
                self.assertIn("Rp120.000", result["response"])

    def test_generated_claim_without_source_is_rejected(self):
        invented = {"choices": [{"message": {"content": "Halo, Kak! Gratis ongkir hari ini."}}]}
        with patch("knowledge.urlopen", return_value=io.BytesIO(json.dumps(invented).encode())):
            result = self.ask("Toko Roemah Craft di kota mana?")
        self.assertEqual(result["response_mode"], "reference")
        self.assertIn("Bekasi", result["response"])

    def test_provider_503_retries_once_then_uses_successful_response(self):
        unavailable = HTTPError("https://provider.example", 503, "unavailable", None, None)
        completion = io.BytesIO(b'{"choices":[{"message":{"content":"{\\"opening\\":\\"ramah\\",\\"fact_ids\\":[0],\\"as_list\\":false}"}}]}')
        with patch("knowledge.urlopen", side_effect=[unavailable, completion]) as provider, patch("knowledge.sleep"):
            result = self.ask("Toko Roemah Craft di kota mana?")
        self.assertEqual(provider.call_count, 2)
        self.assertLessEqual(provider.call_args.kwargs["timeout"], 5)
        self.assertEqual(result["response_mode"], "generated")
        self.assertIn("Bekasi", result["response"])

    def test_second_503_falls_back_to_reference(self):
        failures = [HTTPError("https://provider.example", 503, "unavailable", None, None) for _ in range(2)]
        with patch("knowledge.urlopen", side_effect=failures) as provider, patch("knowledge.sleep"):
            result = self.ask("Berapa harga buket snack varian 2?")
        self.assertEqual(provider.call_count, 2)
        self.assertEqual(result["response_mode"], "reference")
        self.assertIn("Rp120.000", result["response"])

    def test_gemini_flash_lite_uses_minimal_reasoning_and_fact_schema(self):
        url = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
        plan = json.dumps({"opening": "ramah", "fact_ids": [0], "as_list": False})
        completion = io.BytesIO(json.dumps({"choices": [{"message": {"content": plan}}]}).encode())
        with patch.dict(os.environ, {"AI_GENERATION_URL": url, "AI_GENERATION_MODEL": "gemini-3.1-flash-lite"}):
            with patch("knowledge.urlopen", return_value=completion) as provider:
                result = self.ask("Toko Roemah Craft di kota mana?")
        self.assertEqual(result["response_mode"], "generated")
        request = provider.call_args.args[0]
        payload = json.loads(request.data)
        self.assertEqual(payload["reasoning_effort"], "minimal")
        self.assertEqual(payload["response_format"]["type"], "json_schema")
        schema = payload["response_format"]["json_schema"]["schema"]
        self.assertFalse(schema["additionalProperties"])
        self.assertEqual(schema["required"], ["opening", "fact_ids", "as_list"])
        self.assertEqual(schema["properties"]["fact_ids"], {
            "type": "array",
            "items": {"type": "integer", "enum": [0]},
            "minItems": 1,
            "maxItems": 1,
        })

    def test_generated_plan_reorders_catalog_without_changing_prices(self):
        def completion(request, timeout):
            facts = json.loads(json.loads(request.data)["messages"][-1]["content"])["facts"]
            self.assertGreater(len(facts), 1)
            order = [fact["id"] for fact in reversed(facts)]
            plan = {"opening": "informatif", "fact_ids": order, "as_list": True}
            self.expected = [fact["text"] for fact in reversed(facts)]
            return io.BytesIO(json.dumps({"choices": [{"message": {"content": json.dumps(plan)}}]}).encode())

        with patch("knowledge.urlopen", side_effect=completion):
            result = self.ask("Berapa harga buket snack?")
        self.assertEqual(result["response_mode"], "generated")
        self.assertIn("katalog simulasi", result["response"])
        self.assertEqual([line[2:] for line in result["response"].splitlines() if line.startswith("• ")], self.expected)

    def test_invalid_fact_ids_fall_back(self):
        for ids in ([], [1], [True], [0, 0]):
            plan = {"opening": "ramah", "fact_ids": ids, "as_list": False}
            data = json.dumps({"choices": [{"message": {"content": json.dumps(plan)}}]}).encode()
            with self.subTest(ids=ids), patch("knowledge.urlopen", return_value=io.BytesIO(data)):
                result = self.ask("Toko Roemah Craft di kota mana?")
                self.assertEqual(result["response_mode"], "reference")
                self.assertIn("Bekasi", result["response"])

    def test_complaints_and_off_topic_never_call_provider(self):
        with patch("knowledge.urlopen") as provider:
            complaint = self.ask("Bunganya layu dan saya kecewa.")
            unknown = self.ask("Bagaimana cara membeli tiket kereta?")
        provider.assert_not_called()
        self.assertEqual(complaint["intent"], "keluhan")
        self.assertEqual(complaint["sentiment"], "negatif")
        self.assertIsNone(unknown["intent"])

    def test_guides_uncertain_shoppers_without_calling_provider(self):
        with patch("knowledge.urlopen") as provider:
            undecided = self.ask("Saya bingung ingin yang mana")
            custom = self.ask("Buat wisuda")
            hello = self.ask("Hallo")
            follow_up = self.ask("Makasih kak")
        provider.assert_not_called()
        self.assertIn("budget", undecided["response"])
        self.assertIn("Bloombox", custom["response"])
        self.assertTrue(hello["response"].startswith("Halo"))
        self.assertTrue(follow_up["response"].startswith("Sama-sama"))

    def test_budget_matches_real_products_and_honors_the_cap(self):
        with patch("knowledge.urlopen") as provider:
            picks = self.ask("buat wisuda, budget 150 ribu")
            strict = self.ask("buket snack di bawah Rp150.000")
            too_low = self.ask("Bloombox budget 20k")
            unrelated = self.ask("rekomendasi tiket kereta, budget 150 ribu")
        provider.assert_not_called()
        self.assertEqual(picks["response_mode"], "reference")
        self.assertIn("Buket Snack Varian 5: Rp150.000", picks["response"])
        self.assertNotIn("Bloombox Tipe 1", picks["response"])
        self.assertIn("Buket Snack Varian 4: Rp140.000", strict["response"])
        self.assertNotIn("Varian 5", strict["response"])
        self.assertIn("belum menemukan pilihan", too_low["response"])
        self.assertIsNone(unrelated["intent"])

    def test_direct_price_question_still_uses_catalog_retrieval(self):
        with patch.dict(os.environ, {"AI_GENERATION_URL": ""}):
            price = self.ask("Berapa harga Bloombox Tipe 2 buat hadiah?")
        self.assertIn("Bloombox Tipe 2: Rp215.000", price["response"])

    def test_readiness_and_openapi_auth(self):
        self.assertEqual(self.client.get("/ready").status_code, 401)
        self.assertTrue(self.client.get("/ready", headers=self.headers).json()["generation_configured"])
        chat = self.client.get("/openapi.json").json()["paths"]["/chat"]["post"]
        self.assertEqual(chat["security"], [{"APIKeyHeader": []}])

    def test_ds_export_ignores_inactive_rows_and_internal_columns(self):
        source = io.StringIO(
            "product,variant,sell price online,product_status,buy price\n"
            "Buket Mawar,Kecil,79000,Active,10000\n"
            "Kemasan,,0,Active,3000\n"
            "Buket Lily,Besar,90000,Inactive,30000\n"
        )
        self.assertEqual(convert(source), [
            {"product": "Buket Mawar", "variant": "Kecil", "sell_price_online": 79000},
            {"product": "Kemasan", "variant": None, "sell_price_online": None},
        ])


if __name__ == "__main__":
    unittest.main()
