"""Layanan prediksi untuk Express. Jalankan dengan Uvicorn dari root proyek."""

import os
from datetime import date
from functools import lru_cache
from pathlib import Path
from secrets import compare_digest

from fastapi import Depends, FastAPI, Header, HTTPException
from openpyxl.utils.exceptions import InvalidFileException
from zipfile import BadZipFile

from forecast import forecast
from overview import read_overview, summarize

app = FastAPI(title="Prediksi Stok Roemah Craft")
DEFAULT_DATA = Path(__file__).with_name("Roemah_Craft_Dataset.xlsx")


@lru_cache(maxsize=1)
def calculate(path, modified_ns, size):
    return forecast(path)


@lru_cache(maxsize=1)
def overview_dataset(path, modified_ns, size):
    return read_overview(path)


@app.get("/health")
def health():
    return {"status": "ok"}


def require_ds_key(x_api_key: str = Header(default="")):
    secret = os.getenv("DS_SERVICE_KEY")
    if not secret:
        raise HTTPException(503, "Kunci layanan DS belum dikonfigurasi.")
    if not compare_digest(secret.encode(), x_api_key.encode()):
        raise HTTPException(401, "Kunci layanan DS tidak valid.")


def read_dataset(loader):
    path = Path(os.getenv("DS_DATASET_PATH", str(DEFAULT_DATA)))
    try:
        metadata = path.stat()
        result = loader(path, metadata.st_mtime_ns, metadata.st_size)
    except (OSError, ValueError, InvalidFileException, BadZipFile):
        raise HTTPException(503, "Dataset analitik belum tersedia atau tidak valid.") from None
    data_kind = "verified" if path.resolve() != DEFAULT_DATA.resolve() and os.getenv("DS_DATA_VERIFIED") == "true" else "demo"
    return result, data_kind


@app.get("/predictions", dependencies=[Depends(require_ds_key)])
def predictions():
    result, data_kind = read_dataset(calculate)
    return {**result, "data_kind": data_kind}


@app.get("/overview", dependencies=[Depends(require_ds_key)])
def overview(start: date | None = None, end: date | None = None):
    if start and end and start > end:
        raise HTTPException(422, "Tanggal awal harus sebelum atau sama dengan tanggal akhir.")
    dataset, data_kind = read_dataset(overview_dataset)
    try:
        result = summarize(dataset, start, end)
    except ValueError:
        raise HTTPException(422, "Rentang tanggal atau nilai transaksi tidak valid.") from None
    return {**result, "data_kind": data_kind}
