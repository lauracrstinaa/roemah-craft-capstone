import os
from secrets import compare_digest

from fastapi import Header, HTTPException, Response
from pydantic import BaseModel, Field, StrictInt


class TelegramChat(BaseModel):
    id: StrictInt
    type: str


class TelegramUser(BaseModel):
    id: StrictInt
    is_bot: bool


class TelegramMessage(BaseModel):
    chat: TelegramChat
    sender: TelegramUser | None = Field(default=None, alias="from")
    text: str | None = None


class TelegramUpdate(BaseModel):
    message: TelegramMessage | None = None


def make_telegram_webhook(answer):
    def telegram_webhook(
        update: TelegramUpdate,
        secret_header: str = Header(default="", alias="X-Telegram-Bot-Api-Secret-Token"),
    ):
        secret = os.environ.get("TELEGRAM_WEBHOOK_SECRET", "")
        if not secret:
            raise HTTPException(503, "Webhook Telegram belum dikonfigurasi.")
        if not compare_digest(secret.encode(), secret_header.encode()):
            raise HTTPException(401, "Token webhook tidak valid.")

        message = update.message
        if (
            message is None
            or message.chat.type != "private"
            or message.sender is None
            or message.sender.is_bot
            or message.sender.id != message.chat.id
            or not message.text
        ):
            return Response(status_code=200)

        chat_id = message.chat.id
        text = message.text.strip()
        if not text:
            return Response(status_code=200)

        owner_ids = {value.strip() for value in os.environ.get("TELEGRAM_OWNER_IDS", "").split(",")}
        command = text.split(maxsplit=1)[0].split("@", maxsplit=1)[0] if text.startswith("/") else None
        if command == "/id":
            reply = f"ID Telegram kamu {chat_id}. Berikan ID ini ke pengelola bot untuk mengaktifkan akses."
        elif str(chat_id) not in owner_ids:
            reply = "Bot ini khusus pemilik Roemah Craft. Kirim /id jika pengelola meminta ID Telegram kamu."
        elif command in {"/start", "/help"}:
            reply = "Halo! Tanya saya tentang katalog Roemah Craft, misalnya Berapa harga buket snack varian 2?"
        elif command:
            reply = "Kirim pertanyaan tentang katalog Roemah Craft, atau ketik /help."
        elif len(text) > 1000:
            reply = "Tolong ringkas pertanyaan hingga 1.000 karakter."
        else:
            reply = answer(text)

        # Telegram menjalankan sendMessage dari respons webhook.
        return {"method": "sendMessage", "chat_id": chat_id, "text": reply[:4000]}

    return telegram_webhook
