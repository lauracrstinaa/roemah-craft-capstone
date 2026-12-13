"""Bangun data simulasi berlabel dari katalog dan kanal penjualan tim DS."""

import argparse
import csv
import hashlib
from pathlib import Path

from openpyxl import load_workbook

from model_offline import features

ROOT = Path(__file__).resolve().parent
TEMPLATES = {
    "intent": {
        "informasi_produk": (
            "Berapa harga produk {item} dan pilihan variannya?",
            "Di katalog, {item} dijual dalam pilihan ukuran apa?",
        ),
        "cara_pemesanan": (
            "Saya mau buat pesanan {item} lewat {channel}. Bagaimana cara bayarnya?",
            "Untuk booking {item} dari {channel}, bagaimana langkah pemesanannya?",
        ),
        "keluhan": (
            "Barang {item} dari pesanan {channel} tiba rusak. Saya minta penanganan.",
            "Saya ingin komplain karena {item} dari pesanan {channel} tidak sesuai.",
        ),
        "informasi_usaha": (
            "Saya mau lihat {item}. Beri tahu alamat toko dan jam operasionalnya.",
            "Sebelum mampir untuk melihat {item}, di mana lokasi toko dan kapan buka?",
        ),
    },
    "sentimen": {
        "positif": (
            "Saya senang dengan {item}, tampilannya bagus dan pelayanannya ramah.",
            "{item} datang rapi. Pengalaman belanjanya menyenangkan dan memuaskan.",
        ),
        "negatif": (
            "Saya kecewa karena {item} tiba rusak dan pesanan tidak sesuai.",
            "{item} datang berantakan, saya tidak puas dengan pengalaman ini.",
        ),
    },
}


def records(workbook, sheet):
    rows = workbook[sheet].values
    headers = next(rows)
    return (dict(zip(headers, row)) for row in rows if any(value is not None for value in row))


def legacy_rows(task):
    with (ROOT / f"{task}_roemah_craft.csv").open(encoding="utf-8-sig", newline="") as source:
        return list(csv.DictReader(source))


def family_name(value):
    return " ".join(features(value, False))


def load_catalog(path):
    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        catalog = {}
        for row in records(workbook, "Product_Master"):
            if str(row["product_status"]).casefold() != "active":
                continue
            name = str(row["product"] or "").strip()
            if name:
                variant = str(row["variant"] or "").strip()
                sku = str(row["sku"] or "").strip()
                catalog.setdefault(family_name(name), (name, variant, sku))
        channels = sorted({str(row["sales_channel"]).strip() for row in records(workbook, "Sales_Transaction")
                           if row["sales_channel"]})
    finally:
        workbook.close()
    if not channels or len(catalog) < 10:
        raise ValueError("Workbook harus memuat kanal penjualan dan minimal 10 keluarga produk aktif.")
    return catalog, channels


def build(workbook, output):
    catalog, channels = load_catalog(workbook)
    legacy = {task: legacy_rows(task) for task in TEMPLATES}
    previous = [" " + family_name(row["teks"]) + " " for rows in legacy.values() for row in rows]
    eligible = [family for family in catalog if not any(f" {family} " in text for text in previous)]
    holdout_count = max(2, len(catalog) // 5)
    if len(eligible) < holdout_count:
        raise ValueError("Keluarga produk baru tidak cukup untuk holdout yang terpisah dari data lama.")
    holdout = set(sorted(eligible, key=lambda name: hashlib.sha256(name.encode()).hexdigest())[:holdout_count])
    output.mkdir(parents=True, exist_ok=True)
    for task, templates in TEMPLATES.items():
        rows = [dict(row, keluarga_produk="", sku_ds="") for row in legacy[task]]
        for index, family in enumerate(sorted(catalog)):
            product, variant, sku = catalog[family]
            item = " ".join(filter(None, (product, variant)))
            is_test = family in holdout
            for label, (training, testing) in templates.items():
                rows.append({
                    "teks": (testing if is_test else training).format(item=item, channel=channels[index % len(channels)]),
                    task: label,
                    "sumber": "simulasi_workbook_ds",
                    "split": "uji" if is_test else "latih",
                    "keluarga_produk": family,
                    "sku_ds": sku,
                })
        file = output / f"{task}_roemah_craft.csv"
        with file.open("w", encoding="utf-8", newline="") as target:
            writer = csv.DictWriter(target, fieldnames=["teks", task, "sumber", "split", "keluarga_produk", "sku_ds"])
            writer.writeheader()
            writer.writerows(rows)
    return len(catalog), sorted(holdout)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    families, holdout = build(args.workbook, args.output)
    print(f"{families} keluarga produk. Holdout DS: {', '.join(holdout)}")
