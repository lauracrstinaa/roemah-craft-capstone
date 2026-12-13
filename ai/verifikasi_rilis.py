"""Verifikasi RAG dan respons provider lewat FastAPI sebelum rilis."""

import argparse
import json
import os
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


def verify(base_url, key, question, expected):
    def call(path, body=None):
        request = Request(
            base_url.rstrip("/") + path,
            headers={"X-API-Key": key, "Content-Type": "application/json"},
            data=json.dumps(body).encode() if body is not None else None,
        )
        try:
            with urlopen(request, timeout=12) as response:
                return json.load(response)
        except HTTPError as error:
            raise ValueError(f"{path} mengembalikan HTTP {error.code}.") from None
        except (OSError, URLError, ValueError):
            raise ValueError(f"{path} tidak dapat dihubungi atau responsnya tidak valid.") from None

    ready = call("/ready")
    if ready.get("status") != "ready" or ready.get("retrieval") != "e5_faiss":
        raise ValueError("FastAPI belum siap dengan indeks E5 + FAISS.")
    if ready.get("generation_configured") is not True:
        raise ValueError("Provider OpenAI atau Gemini belum dikonfigurasi.")

    result = call("/chat", {"message": question})
    if result.get("response_mode") != "generated":
        raise ValueError("Provider belum menghasilkan respons valid. FastAPI memakai jawaban cadangan.")
    if expected.casefold() not in result.get("response", "").casefold():
        raise ValueError("Respons tidak memuat fakta yang diharapkan dari sumber rujukan.")
    return ready.get("catalog", "unknown")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base_url")
    parser.add_argument("--message", default="Berapa harga buket snack varian 2?")
    parser.add_argument("--expect", default="Buket Snack Varian 2: Rp120.000")
    args = parser.parse_args()
    parsed = urlsplit(args.base_url)
    if parsed.username or parsed.password or not (
        (parsed.scheme == "https" and parsed.hostname)
        or (parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1", "::1"})
    ):
        parser.error("Gunakan URL dasar HTTPS atau HTTP loopback untuk pengujian lokal.")
    key = os.getenv("AI_SERVICE_KEY")
    if not key:
        parser.error("Setel AI_SERVICE_KEY pada environment terminal pengujian.")
    try:
        catalog = verify(args.base_url, key, args.message, args.expect)
    except ValueError as error:
        parser.exit(1, f"GAGAL: {error}\n")
    print(f"LULUS: FastAPI siap, retrieval E5 + FAISS dan jawaban generatif memuat fakta rujukan. Katalog: {catalog}.")


if __name__ == "__main__":
    main()
