"""Ubah ekspor CSV Product_Master dari tim DS menjadi input katalog AI."""

import argparse
import csv
import json
from decimal import Decimal, InvalidOperation
from pathlib import Path


def convert(source):
    items = []
    keys = set()
    for line, row in enumerate(csv.DictReader(source), start=2):
        if not {"product", "variant", "sell price online", "product_status"} <= row.keys():
            raise ValueError("Kolom wajib: product, variant, sell price online, product_status.")
        if row["product_status"].strip().casefold() != "active":
            continue
        product, variant = (row[key].strip() for key in ("product", "variant"))
        try:
            price = Decimal((row["sell price online"] or "").strip() or "0")
            if not price.is_finite() or price < 0 or price != price.to_integral_value():
                raise InvalidOperation
        except InvalidOperation as error:
            raise ValueError(f"Baris {line}: harga online harus berupa rupiah bulat nonnegatif atau kosong.") from error
        key = (product.casefold(), variant.casefold())
        if not product or key in keys:
            raise ValueError(f"Baris {line}: nama produk kosong atau kombinasi produk dan varian berulang.")
        keys.add(key)
        items.append({"product": product, "variant": variant or None, "sell_price_online": int(price) if price else None})
    if not items:
        raise ValueError("Tidak ada produk aktif yang bisa diterbitkan.")
    return items


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.source.resolve() == args.output.resolve():
        parser.error("File sumber dan tujuan harus berbeda.")
    try:
        with args.source.open(encoding="utf-8-sig", newline="") as source:
            items = convert(source)
        args.output.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f"{len(items)} produk aktif siap diperiksa sebelum dipakai asisten.")


if __name__ == "__main__":
    main()
