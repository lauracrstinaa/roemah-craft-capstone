import os
import re
from secrets import compare_digest
import json
import math
from evaluasi_model import TrainedModel
from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.security import APIKeyHeader
from pydantic import BaseModel, Field, field_validator
from starlette.concurrency import run_in_threadpool

from aktifkan_telegram import register_render_webhook
from model_offline import features
from shopping_guide import WELCOME, guide_customer
from telegram_bot import make_telegram_webhook
from whatsapp_bot import make_whatsapp_router
from knowledge import CATALOG, CATALOG_IS_SIMULATION, SEMANTIC_INDEX, answer_with_context, generation_config, retrieve


class TextInput(BaseModel):
    text: str = Field(min_length=1, max_length=2000)

    @field_validator("text")
    @classmethod
    def validate_text(cls, text):
        text = text.strip()
        if not text:
            raise ValueError("Teks wajib diisi.")
        return text


class Result(BaseModel):
    intent: str | None = None
    sentiment: str | None = None
    reply: str | None = None
    status: str


@asynccontextmanager
async def lifespan(_app):
    await run_in_threadpool(register_render_webhook)
    yield


app = FastAPI(title="Roemah Craft AI Lokal", version="0.3.0", lifespan=lifespan)
artifacts = json.loads(Path(__file__).with_name("model_terlatih.json").read_text(encoding="utf-8"))
intent_model = TrainedModel(artifacts["intent"])
sentiment_model = TrainedModel(artifacts["sentimen"])
GREETINGS = {"halo", "hallo", "hai", "hi", "hello", "halo kak", "hallo kak", "hai kak", "halo min", "hai min", "selamat pagi", "selamat siang", "selamat sore", "selamat malam"}
# Kata penanda dipakai untuk membatasi perutean demo pada pertanyaan seputar toko.
SHOP_TERMS = set("""
buket bouquet bunga bunganya mawar tulip kerajinan craft roemah hadiah hampers
dekorasi toko tokonya admin alamat lokasi jam operasional instagram faq
produk katalog stok ketersediaan varian paket paketku pesanan pesan bayarnya order
pemesanan prebooking booking custom dp pembayaran pengiriman barang dikirim
kemasan aksesori penjual komplain keluhan rusak refund retur kartu ucapan
""".split())
RENTAL_TERMS = {"sewa", "nyewa", "menyewa", "penyewaan"}
SHOP_TERMS.update(RENTAL_TERMS)
# Nama produk dan grup dari katalog ikut dikenali (bloombox, sewa, jasa, gerbera, ...),
# supaya produk di luar buket tidak dianggap di luar konteks.
GENERIC_CATALOG_WORDS = {"uang", "segar", "satuan", "kecil", "acara"}
SHOP_TERMS |= {
    word
    for item, _, _ in CATALOG
    for word in features(f"{item['product']} {item.get('item_group') or ''}", False)
    if len(word) >= 4 and not word.isdigit() and word not in GENERIC_CATALOG_WORDS
}
UNRELATED_TERMS = set("""
tiket kereta pesawat penerbangan hotel bioskop film sepakbola resep
matematika kuadrat cuaca kripto bitcoin saham pemilu geopolitik
""".split())

# Sinyal eksplisit membantu pada frasa yang jarang muncul di data latih.
INTENT_PATTERNS = (
    ("keluhan", re.compile(
        r"\b(remuk|rusak|layu|sobek|penyok|komplain|salah (?:tulis|cetak)|tidak sesuai)\b"
    )),
    ("cara_pemesanan", re.compile(
        r"\b(?:pesan|order|booking)\b.*\b(?:minimal|berapa hari|bayarnya)\b"
    )),
    ("informasi_produk", re.compile(r"\b(?:" + "|".join(sorted(RENTAL_TERMS)) + r")\b")),
    ("informasi_produk", re.compile(
        r"\b(?:udah|sudah|apakah)\s+(?:termasuk|include)\b"
    )),
)
NEGATIVE_SIGNALS = re.compile(
    r"\b(salah (?:ukuran|warna|desain)|meleset|(?:tidak|kurang|nggak|gak) sesuai|"
    r"tidak puas|kurang puas|nggak puas|(?:saya|aku|kami) kecewa)\b"
)
POSITIVE_SIGNALS = re.compile(r"\b(puas|sesuai (?:yang )?(?:(?:saya|aku|kami) )?(?:minta|pesan|inginkan))\b")

REPLIES = {
    "informasi_produk": "Produk apa yang ingin kamu tanyakan? Admin bisa bantu cek pilihan dan ketersediaannya.",
    "cara_pemesanan": "Untuk pemesanan, siapkan nama produk, jumlah, dan tanggal dibutuhkan. Hubungi admin Roemah Craft untuk konfirmasi.",
    "keluhan": "Terima kasih sudah memberi tahu kami. Hubungi admin Roemah Craft untuk menindaklanjuti keluhannya.",
    "informasi_usaha": "Untuk alamat, jam buka, atau kontak terbaru, silakan cek kanal resmi Roemah Craft.",
}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict-intent", response_model=Result)
def predict_intent(payload: TextInput):
    words = features(payload.text, False)
    if " ".join(words) in GREETINGS:
        return Result(status="greeting", reply=WELCOME)
    terms = set(words)
    has_shop_context = bool(terms & SHOP_TERMS) and not bool(terms & UNRELATED_TERMS)
    label = None
    if has_shop_context:
        normalized = " ".join(words)
        label = next((name for name, pattern in INTENT_PATTERNS if pattern.search(normalized)), None)
        if label is None:
            label = intent_model.predict(payload.text)
    if label is None:
        return Result(status="fallback", reply="Aku bisa bantu cek harga, cari ide hadiah sesuai budget, atau jelaskan cara pesan. Coba ketik “budget 150 ribu” atau sebut nama produknya, Kak 🌷")
    return Result(status="ok", intent=label, reply=REPLIES[label])


@app.post("/predict-sentiment", response_model=Result)
def predict_sentiment(payload: TextInput):
    normalized = " ".join(features(payload.text, False))
    if NEGATIVE_SIGNALS.search(normalized):
        label = "negatif"
    elif POSITIVE_SIGNALS.search(normalized):
        label = "positif"
    else:
        label = sentiment_model.predict(payload.text)
    return Result(status="ok" if label else "fallback", sentiment=label)

@app.get("/", include_in_schema=False)
def demo():
    return FileResponse(Path(__file__).with_name("demo.html"), media_type="text/html")



class ChatInput(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


class ChatResult(BaseModel):
    intent: str | None
    intent_confidence: float | None
    sentiment: str | None
    response: str
    response_mode: str


api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def require_service_key(x_api_key: str | None = Depends(api_key_header)):
    secret = os.environ.get("AI_SERVICE_KEY")
    if not secret:
        raise HTTPException(503, "AI_SERVICE_KEY belum dikonfigurasi.")
    if x_api_key is None or not compare_digest(secret.encode(), x_api_key.encode()):
        raise HTTPException(401, "API key tidak valid.")


@app.get("/ready", dependencies=[Depends(require_service_key)])
def readiness():
    return {
        "status": "ready",
        "retrieval": "e5_faiss" if SEMANTIC_INDEX is not None else "lexical",
        "generation_configured": generation_config() is not None,
        "catalog": "simulation" if CATALOG_IS_SIMULATION else "approved",
    }


@app.post("/chat", response_model=ChatResult, dependencies=[Depends(require_service_key)])
def chat(payload: ChatInput):
    text = payload.message.strip()
    if not text:
        raise HTTPException(422, "Pesan wajib diisi.")
    prediction = predict_intent(TextInput(text=text))
    sentiment = None
    confidence = None
    reply = prediction.reply
    response_mode = "template"
    words = set(features(text, False))
    if prediction.status != "greeting" and prediction.intent != "keluhan" and not words & (UNRELATED_TERMS | RENTAL_TERMS):
        guided = guide_customer(text)
        if guided:
            reply, response_mode = guided
            return ChatResult(
                intent="informasi_produk" if response_mode == "reference" else None,
                intent_confidence=None, sentiment=None, response=reply, response_mode=response_mode,
            )
    if prediction.intent == "informasi_produk" and words & RENTAL_TERMS:
        reply = ("Saya bisa bantu cek katalog sewa Roemah Craft. Sebutkan nama perlengkapan atau variannya. "
                 "Untuk tarif atau ketersediaan yang belum tercantum, silakan konfirmasi ke admin.")
    elif prediction.intent == "informasi_produk" and words & {"harga", "harganya", "berapa", "berapaan", "biaya"}:
        reply = ("Saya belum bisa memastikan harga produk yang kamu tanyakan. "
                 "Silakan hubungi admin Roemah Craft untuk harga sesuai produk dan variannya.")
    context = retrieve(text, prediction.intent)
    if context:
        reply, response_mode = answer_with_context(context)
    if prediction.intent == "keluhan":
        sentiment = predict_sentiment(TextInput(text=text)).sentiment
    if prediction.intent:
        scores = intent_model.score(text)
        if prediction.intent in scores:
            peak = max(scores.values())
            weights = {label: math.exp(score - peak) for label, score in scores.items()}
            confidence = round(weights[prediction.intent] / sum(weights.values()), 4)
    return ChatResult(intent=prediction.intent, intent_confidence=confidence,
                      sentiment=sentiment, response=reply, response_mode=response_mode)


def answer_catalog(message: str) -> str:
    return chat(ChatInput(message=message)).response


app.add_api_route(
    "/telegram/webhook",
    make_telegram_webhook(answer_catalog),
    methods=["POST"],
    include_in_schema=False,
)
app.include_router(make_whatsapp_router(answer_catalog))
