"""Prediksi pemakaian stok tujuh hari dari pergerakan historis per SKU."""

from collections import defaultdict
from datetime import date, datetime, timedelta
from math import ceil, isfinite
from statistics import mean

from openpyxl import load_workbook

WEEK = timedelta(days=7)
USAGE_SOURCES = {"penjualan", "pemakaian produksi"}
MODELS = {"naive_1w": 1, "moving_average_4w": 4}


def records(workbook, sheet, required):
    if sheet not in workbook.sheetnames:
        raise ValueError(f"Sheet {sheet} wajib tersedia.")
    rows = workbook[sheet].values
    names = next(rows, ())
    if not required.issubset(names):
        raise ValueError(f"Kolom {', '.join(sorted(required - set(names)))} wajib tersedia di {sheet}.")
    return [dict(zip(names, row)) for row in rows if any(value is not None for value in row)]


def number(value, name, signed=False):
    if type(value) not in (int, float) or not isfinite(value) or (not signed and value < 0):
        raise ValueError(f"Nilai {name} tidak valid pada dataset.")
    return value


def backtest(series, start, end):
    errors = {name: 0 for name in MODELS}
    actual, samples = 0, 0
    for values in series.values():
        for index in range(start, end):
            target = values[index]
            actual += target
            samples += 1
            for name, weeks in MODELS.items():
                errors[name] += abs(mean(values[index - weeks:index]) - target)
    return {
        name: {"mae": round(error / samples, 4),
               "wape_pct": round(error / actual * 100, 2) if actual else None}
        for name, error in errors.items()
    }


def forecast(source):
    with_data = load_workbook(source, read_only=True, data_only=True)
    try:
        products = records(with_data, "Product_Master", {
            "sku", "product", "variant", "track inventory", "product_status", "unit",
            "opening_stock", "minimum_stock",
        })
        movements = records(with_data, "Inventory_Movement", {
            "sku", "movement_id", "date", "movement_type", "source", "quantity", "stock_after",
        })
    finally:
        with_data.close()

    tracked = {}
    all_skus = set()
    for product in products:
        sku = str(product["sku"] or "").strip()
        if not sku or sku in all_skus:
            raise ValueError("SKU kosong atau duplikat di Product_Master.")
        all_skus.add(sku)
        if (str(product["track inventory"]).strip().casefold() == "yes"
                and str(product["product_status"]).strip().casefold() == "active"):
            tracked[sku] = product

    last_stock = {}
    usage = defaultdict(float)
    dates = []
    movement_ids = set()
    for row in movements:
        sku = str(row["sku"] or "").strip()
        if sku not in all_skus:
            raise ValueError("Pergerakan stok mengandung SKU di luar master produk.")
        movement_id = str(row["movement_id"] or "").strip()
        if not movement_id or movement_id in movement_ids:
            raise ValueError("ID pergerakan kosong atau duplikat.")
        movement_ids.add(movement_id)
        observed = row["date"]
        if isinstance(observed, datetime):
            observed = observed.date()
        if not isinstance(observed, date):
            try:
                observed = date.fromisoformat(str(observed))
            except ValueError:
                raise ValueError("Tanggal pergerakan harus berupa tanggal yang valid.") from None
        dates.append(observed)
        if sku not in tracked:
            continue
        stock = number(row["stock_after"], "stok akhir")
        position = (observed, movement_id)
        if sku not in last_stock or position > last_stock[sku][0]:
            last_stock[sku] = position, stock
        if (str(row["movement_type"]).strip().casefold() == "stock out"
                and str(row["source"]).strip().casefold() in USAGE_SOURCES):
            usage[sku, observed] += abs(number(row["quantity"], "jumlah pergerakan", signed=True))

    if not tracked or not dates:
        return {"rows": [], "reason": "insufficient_history"}
    end = max(dates)
    weeks = ((end - min(dates)).days + 1) // 7
    if weeks < max(MODELS.values()):
        return {"rows": [], "reason": "insufficient_history", "data_through": end.isoformat()}
    first = end - timedelta(days=weeks * 7 - 1)
    series = {sku: [0.0] * weeks for sku in tracked}
    for (sku, observed), quantity in usage.items():
        if observed >= first:
            series[sku][(observed - first).days // 7] += quantity

    selected = "moving_average_4w"
    evaluation = None
    if weeks >= 16:
        # Pilih model di blok validasi. Empat periode paling akhir hanya untuk evaluasi.
        validation = backtest(series, weeks - 8, weeks - 4)
        selected = min(MODELS, key=lambda name: validation[name]["mae"])
        evaluation = {
            "validation": validation,
            "holdout": backtest(series, weeks - 4, weeks),
            "validation_from": (first + WEEK * (weeks - 8)).isoformat(),
            "holdout_from": (first + WEEK * (weeks - 4)).isoformat(),
            "through": end.isoformat(),
            "slots_per_period": len(series) * 4,
        }

    rows = []
    for sku, product in tracked.items():
        quantity = ceil(mean(series[sku][-MODELS[selected]:]))
        stock = last_stock[sku][1] if sku in last_stock else number(product["opening_stock"], "stok awal")
        minimum = number(product["minimum_stock"], "stok minimum")
        rows.append({
            "sku": sku,
            "product": " — ".join(str(value).strip() for value in (product["product"], product["variant"]) if value),
            "unit": str(product["unit"] or ""),
            "stock_on_hand": stock,
            "prediksi_pakai_minggu_depan": quantity,
            "saran_restock": max(0, ceil(quantity + minimum - stock)),
        })
    rows.sort(key=lambda row: (-row["saran_restock"], row["sku"]))
    return {
        "rows": rows,
        "data_through": end.isoformat(),
        "forecast_from": (end + timedelta(days=1)).isoformat(),
        "forecast_through": (end + WEEK).isoformat(),
        "full_weeks": weeks,
        "model": selected,
        "evaluation": evaluation,
    }
