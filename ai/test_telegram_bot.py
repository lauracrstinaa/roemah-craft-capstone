import os
import unittest
from unittest.mock import Mock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from telegram_bot import make_telegram_webhook


class TelegramWebhookTest(unittest.TestCase):
    def setUp(self):
        self.answer = Mock(return_value="Buket Snack Varian 2 Rp120.000")
        app = FastAPI()
        app.add_api_route("/telegram/webhook", make_telegram_webhook(self.answer), methods=["POST"])
        self.client = TestClient(app)
        self.env = patch.dict(os.environ, {"TELEGRAM_WEBHOOK_SECRET": "test-secret", "TELEGRAM_OWNER_IDS": "123, 789"})
        self.env.start()
        self.addCleanup(self.env.stop)

    def deliver(self, text, user=123, chat_type="private", secret="test-secret"):
        return self.client.post("/telegram/webhook", headers={"X-Telegram-Bot-Api-Secret-Token": secret}, json={
            "message": {"from": {"id": user, "is_bot": False}, "chat": {"id": user, "type": chat_type}, "text": text}
        })

    def test_authorized_owner_receives_catalog_reply(self):
        question = "Berapa harga buket snack varian 2?"
        response = self.deliver(question)
        self.assertEqual(response.json(), {
            "method": "sendMessage", "chat_id": 123, "text": "Buket Snack Varian 2 Rp120.000",
        })
        self.answer.assert_called_once_with(question)

    def test_missing_configuration_and_invalid_secret_block_requests(self):
        self.assertEqual(self.deliver("buket", secret="wrong").status_code, 401)
        with patch.dict(os.environ, {"TELEGRAM_WEBHOOK_SECRET": ""}):
            self.assertEqual(self.deliver("buket").status_code, 503)
        self.answer.assert_not_called()

    def test_other_accounts_cannot_call_ai(self):
        denied = self.deliver("buket", user=456)
        self.assertIn("khusus pemilik", denied.json()["text"])
        self.assertIn("456", self.deliver("/id", user=456).json()["text"])
        self.answer.assert_not_called()

    def test_groups_and_nontext_messages_are_ignored(self):
        self.assertEqual(self.deliver("buket", chat_type="group").content, b"")
        self.assertEqual(self.deliver(None).content, b"")
        self.answer.assert_not_called()

    def test_start_and_long_input_have_fixed_replies(self):
        self.assertIn("Halo", self.deliver("/start", user=789).json()["text"])
        self.assertIn("1.000", self.deliver("a" * 1001).json()["text"])
        self.answer.assert_not_called()

    def test_deployed_app_uses_the_same_catalog_as_web_chat(self):
        from api import app

        question = "Berapa harga buket snack varian 2?"
        telegram_message = {
            "from": {"id": 123, "is_bot": False},
            "chat": {"id": 123, "type": "private"},
            "text": question,
        }
        client = TestClient(app)
        with patch.dict(os.environ, {"AI_SERVICE_KEY": "web-test-key", "AI_GENERATION_URL": ""}):
            web = client.post("/chat", headers={"X-API-Key": "web-test-key"}, json={"message": question})
            telegram = client.post(
                "/telegram/webhook",
                headers={"X-Telegram-Bot-Api-Secret-Token": "test-secret"},
                json={"message": telegram_message},
            )
        self.assertEqual(telegram.status_code, 200)
        self.assertEqual(telegram.json()["text"], web.json()["response"])
        self.assertIn("Rp120.000", telegram.json()["text"])
