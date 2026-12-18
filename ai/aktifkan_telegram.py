"""Daftarkan webhook bot khusus Roemah Craft tanpa menyimpan token."""

import getpass
import json
import re
from urllib.error import URLError
from urllib.request import Request, urlopen

WEBHOOK_URL = "https://roemah-craft-ai.onrender.com/telegram/webhook"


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
