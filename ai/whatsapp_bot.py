import hashlib
import hmac
import json
import logging
import os
from collections import OrderedDict
from pathlib import Path
from threading import Lock
from time import monotonic
from urllib.error import URLError
from urllib.request import Request, urlopen

from fastapi import APIRouter, Header, HTTPException, Query, Request as WebRequest
from fastapi.responses import FileResponse, PlainTextResponse
from starlette.concurrency import run_in_threadpool

LOGGER = logging.getLogger("uvicorn.error")


def send_whatsapp(phone_id, token, recipient, reply):
    request = Request(
        f"https://graph.facebook.com/v23.0/{phone_id}/messages",
        data=json.dumps({
            "messaging_product": "whatsapp",
            "to": recipient,
            "type": "text",
            "text": {"body": reply[:4000]},
        }).encode("utf-8"),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=8) as response:
            result = json.load(response)
    except (URLError, TimeoutError, ValueError):
        raise HTTPException(502, "Meta belum mengonfirmasi pengiriman balasan.") from None
    if not result.get("messages"):
        raise HTTPException(502, "Meta belum mengonfirmasi pengiriman balasan.")


def make_whatsapp_router(answer):
    router = APIRouter(prefix="/whatsapp", include_in_schema=False)
    # Deduplicate Meta retries while this demo instance is running.
    completed = OrderedDict()
    processing = set()
    lock = Lock()

    @router.get("/privacy")
    def privacy_policy():
        return FileResponse(Path(__file__).with_name("whatsapp_privacy.html"), media_type="text/html")

    @router.get("/webhook", response_class=PlainTextResponse)
    def verify_webhook(
        mode: str = Query("", alias="hub.mode"),
        verify_token: str = Query("", alias="hub.verify_token"),
        challenge: str = Query("", alias="hub.challenge"),
    ):
        expected = os.getenv("WHATSAPP_VERIFY_TOKEN", "")
        if not expected:
            raise HTTPException(503, "Webhook WhatsApp belum dikonfigurasi.")
        if mode != "subscribe" or not challenge or not hmac.compare_digest(expected.encode(), verify_token.encode()):
            raise HTTPException(403, "Verifikasi webhook tidak valid.")
        return challenge

    def process_update(payload, phone_id, token, allowed_numbers):
        if payload.get("object") != "whatsapp_business_account":
            return
        for entry in payload.get("entry", []):
            for change in entry.get("changes", []):
                value = change.get("value", {})
                if change.get("field") != "messages" or value.get("metadata", {}).get("phone_number_id") != phone_id:
                    continue
                for status in value.get("statuses", []):
                    state = status.get("status")
                    if state in ("sent", "delivered", "read", "failed"):
                        codes = [item["code"] for item in status.get("errors", []) if type(item.get("code")) is int]
                        LOGGER.info("WhatsApp delivery status=%s error_codes=%s", state, codes)
                for message in value.get("messages", []):
                    message_id = message.get("id")
                    sender = message.get("from")
                    text = message.get("text", {}).get("body", "").strip()
                    if not message_id or message.get("type") != "text" or not text:
                        continue
                    if sender not in allowed_numbers:
                        LOGGER.info("WhatsApp text ignored because sender is not an allowed demo number")
                        continue
                    with lock:
                        if message_id in completed:
                            continue
                        if message_id in processing:
                            raise HTTPException(503, "Pesan WhatsApp masih diproses.")
                        processing.add(message_id)
                    try:
                        reply = answer(text) if len(text) <= 1000 else "Tolong ringkas pertanyaan hingga 1.000 karakter."
                        send_whatsapp(phone_id, token, sender, reply)
                        LOGGER.info("WhatsApp accepted a catalog reply")
                        with lock:
                            completed[message_id] = monotonic()
                            while completed and (len(completed) > 2048 or next(iter(completed.values())) < monotonic() - 86400):
                                completed.popitem(last=False)
                    finally:
                        with lock:
                            processing.discard(message_id)

    @router.post("/webhook")
    async def receive_webhook(request: WebRequest, signature: str = Header("", alias="X-Hub-Signature-256")):
        app_secret = os.getenv("WHATSAPP_APP_SECRET", "")
        token = os.getenv("WHATSAPP_ACCESS_TOKEN", "")
        phone_id = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "")
        allowed_numbers = {
            number.strip().removeprefix("+")
            for number in os.getenv("WHATSAPP_ALLOWED_NUMBERS", "").split(",")
            if number.strip()
        }
        if not app_secret or not token or not phone_id.isascii() or not phone_id.isdecimal() or not allowed_numbers:
            raise HTTPException(503, "Demo WhatsApp belum dikonfigurasi.")

        raw = await request.body()
        expected = "sha256=" + hmac.new(app_secret.encode(), raw, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected.encode(), signature.encode()):
            raise HTTPException(403, "Tanda tangan webhook tidak valid.")
        try:
            payload = json.loads(raw)
        except (ValueError, UnicodeError):
            raise HTTPException(400, "Payload webhook tidak valid.") from None
        if not isinstance(payload, dict):
            raise HTTPException(400, "Payload webhook tidak valid.")
        await run_in_threadpool(process_update, payload, phone_id, token, allowed_numbers)
        return {"status": "ok"}

    return router
