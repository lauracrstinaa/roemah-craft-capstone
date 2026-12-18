import hashlib
import hmac
import json
import os
import unittest
from unittest.mock import Mock, patch

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from whatsapp_bot import make_whatsapp_router


class WhatsAppWebhookTest(unittest.TestCase):
    def setUp(self):
        self.answer = Mock(return_value="Buket Snack Varian 2 Rp120.000")
        self.app = FastAPI()
        self.app.include_router(make_whatsapp_router(self.answer))
        self.client = TestClient(self.app)
        settings = patch.dict(os.environ, {
            "WHATSAPP_VERIFY_TOKEN": "test-challenge-token",
            "WHATSAPP_APP_SECRET": "test-app-secret",
            "WHATSAPP_ACCESS_TOKEN": "test-access-token",
            "WHATSAPP_PHONE_NUMBER_ID": "123456",
            "WHATSAPP_ALLOWED_NUMBERS": "+628123456789",
        })
        settings.start()
        self.addCleanup(settings.stop)
        self.send = self.enterContext(patch("whatsapp_bot.send_whatsapp"))

    def deliver(self, number="628123456789", phone_id="123456", message_id="wamid.demo", signed=True):
        data = json.dumps({"object": "whatsapp_business_account", "entry": [{"changes": [{
            "field": "messages",
            "value": {"metadata": {"phone_number_id": phone_id}, "messages": [{
                "id": message_id, "from": number, "type": "text",
                "text": {"body": "Berapa harga buket snack varian 2?"},
            }]},
        }]}]}).encode()
        signature = "sha256=" + hmac.new(b"test-app-secret", data, hashlib.sha256).hexdigest()
        return self.client.post("/whatsapp/webhook", content=data, headers={
            "X-Hub-Signature-256": signature if signed else "sha256=wrong",
        })

    def test_meta_handshake_returns_plain_challenge_only_for_matching_token(self):
        params = {"hub.mode": "subscribe", "hub.verify_token": "test-challenge-token", "hub.challenge": "417"}
        good = self.client.get("/whatsapp/webhook", params=params)
        self.assertEqual(good.status_code, 200)
        self.assertEqual(good.text, "417")
        params["hub.verify_token"] = "wrong"
        self.assertEqual(self.client.get("/whatsapp/webhook", params=params).status_code, 403)

    def test_authorized_message_gets_one_response_even_if_meta_retries(self):
        self.assertEqual(self.deliver().status_code, 200)
        self.assertEqual(self.deliver().status_code, 200)
        self.answer.assert_called_once_with("Berapa harga buket snack varian 2?")
        self.send.assert_called_once_with("123456", "test-access-token", "628123456789", "Buket Snack Varian 2 Rp120.000")

    def test_invalid_signatures_other_numbers_and_other_phone_ids_do_not_use_ai(self):
        self.assertEqual(self.deliver(signed=False).status_code, 403)
        self.assertEqual(self.deliver(number="628111111111").status_code, 200)
        self.assertEqual(self.deliver(phone_id="654321").status_code, 200)
        self.answer.assert_not_called()
        self.send.assert_not_called()

    def test_incomplete_configuration_rejects_delivery(self):
        with patch.dict(os.environ, {"WHATSAPP_ACCESS_TOKEN": ""}):
            self.assertEqual(self.deliver().status_code, 503)
        self.answer.assert_not_called()
        self.send.assert_not_called()

    def test_failed_delivery_can_retry(self):
        self.send.side_effect = [HTTPException(502, "Gagal"), None]
        self.assertEqual(self.deliver().status_code, 502)
        self.assertEqual(self.deliver().status_code, 200)
        self.assertEqual(self.send.call_count, 2)
