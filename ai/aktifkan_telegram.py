"""Daftarkan webhook Telegram Roemah Craft dari CLI atau Render."""

import getpass
import json
import logging
import os
import re
from urllib.error import URLError
from urllib.request import Request, urlopen

WEBHOOK_URL = "https://roemah-craft-ai.onrender.com/telegram/webhook"
LOGGER = logging.getLogger("uvicorn.error")


def telegram(token, method, **params):
    request = Request(
        f"https://api.telegram.org/bot{token}/{method}",
        data=json.dumps(params).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=15) as response:
            result = json.load(response)
    except (URLError, TimeoutError, ValueError):
        raise SystemExit(f"{method} gagal. Periksa token bot dan koneksi Telegram.") from None
    if not result.get("ok"):
        raise SystemExit(f"Telegram menolak {method}.")
    return result["result"]


def register_render_webhook():
    token = os.getenv("TELEGRAM_BOT_TOKEN", "")
    if not token or os.getenv("RENDER_EXTERNAL_URL", "").rstrip("/") + "/telegram/webhook" != WEBHOOK_URL:
        return
    secret = os.getenv("TELEGRAM_WEBHOOK_SECRET", "")
    if not re.fullmatch(r"[0-9]+:[A-Za-z0-9_-]+", token) or not re.fullmatch(r"[A-Za-z0-9_-]{32,256}", secret):
        LOGGER.warning("Telegram webhook configuration is incomplete or invalid")
        return
    try:
        current_url = telegram(token, "getWebhookInfo")["url"]
        if current_url not in ("", WEBHOOK_URL):
            LOGGER.warning("Telegram bot is already connected to a different webhook")
            return
        telegram(token, "setWebhook", url=WEBHOOK_URL, secret_token=secret, allowed_updates=["message"])
        if telegram(token, "getWebhookInfo")["url"] == WEBHOOK_URL:
            LOGGER.info("Telegram webhook registered for Roemah Craft")
        else:
            LOGGER.warning("Telegram webhook URL did not match after registration")
    except (SystemExit, KeyError, TypeError):
        LOGGER.warning("Telegram webhook registration failed")


def main():
    token = getpass.getpass("Token BotFather: ").strip()
    if not re.fullmatch(r"[0-9]+:[A-Za-z0-9_-]+", token):
        raise SystemExit("Format token BotFather tidak valid.")
    bot = telegram(token, "getMe")["username"]
    existing_url = telegram(token, "getWebhookInfo")["url"]
    if existing_url and existing_url != WEBHOOK_URL:
        raise SystemExit("Bot ini sudah terhubung ke layanan lain. Pakai bot khusus Roemah Craft.")
    if input(f"Daftarkan @{bot} ke Render Roemah Craft? Ketik YA: ").strip() != "YA":
        return

    secret = getpass.getpass("Nilai TELEGRAM_WEBHOOK_SECRET di Render: ").strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{32,256}", secret):
        raise SystemExit("Gunakan secret acak 32–256 karakter dari A–Z, a–z, 0–9, _ atau -.")

    telegram(token, "setWebhook", url=WEBHOOK_URL, secret_token=secret, allowed_updates=["message"])
    if telegram(token, "getWebhookInfo")["url"] != WEBHOOK_URL:
        raise SystemExit("Alamat webhook yang dilaporkan Telegram belum cocok.")
    print(f"Webhook terdaftar. Buka https://t.me/{bot} dan tekan Start.")


if __name__ == "__main__":
    main()
