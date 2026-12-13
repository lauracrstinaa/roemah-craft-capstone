"""Ringkasan berdasarkan penjualan selesai dan buku kas historis."""

from collections import Counter
from datetime import date, datetime
from openpyxl import load_workbook

from forecast import number, records


def observation(value):
    if isinstance(value, datetime):
        return value.date()
    return value if isinstance(value, date) else date.fromisoformat(str(value))


def read_overview(source):
    book = load_workbook(source, read_only=True, data_only=True)
    try:
        sales = records(book, "Sales_Transaction", {
            "date", "transaction_id", "transaction_status", "product", "sales_channel",
            "sales qty", "unit_price_applied", "discount",
        })
        cash = records(book, "Financial_Transaction", {"date", "transaction_type", "amount"})
    finally:
        book.close()

    sales = [(observation(row["date"]), row) for row in sales]
    cash = [(observation(row["date"]), row) for row in cash]
    dates = [day for day, _ in sales + cash]
    if not dates:
        raise ValueError("Tidak ada transaksi di dataset.")
    return sales, cash, min(dates), max(dates)


def summarize(dataset, start=None, end=None):
    sales, cash, first, last = dataset
    start, end = start or first, end or last
    if start > end:
        raise ValueError("Tanggal awal harus sebelum atau sama dengan tanggal akhir.")

    channels, products = Counter(), Counter()
    units = 0
    transactions = set()
    for day, row in sales:
        if not start <= day <= end or str(row["transaction_status"]).strip().casefold() != "completed":
            continue
        quantity = number(row["sales qty"], "jumlah terjual")
        net = quantity * number(row["unit_price_applied"], "harga jual") - number(row["discount"] or 0, "diskon")
        if net < 0:
            raise ValueError("Diskon lebih besar dari penjualan bruto.")
        units += quantity
        transactions.add(str(row["transaction_id"]))
        channels[str(row["sales_channel"] or "Belum dikategorikan")] += net
        products[str(row["product"] or "Belum dikategorikan")] += net

    flows = Counter()
    for day, row in cash:
        if start <= day <= end:
            kind = str(row["transaction_type"]).strip().casefold()
            if kind in {"income", "expense"}:
                flows[kind] += number(row["amount"], "nominal kas")

    return {
        "from": start.isoformat(), "to": end.isoformat(), "data_from": first.isoformat(), "data_through": last.isoformat(),
        "sales_net": sum(channels.values()), "orders": len(transactions), "units": units,
        "cash_income": flows["income"], "cash_expense": flows["expense"],
        "channels": [{"label": label, "amount": amount} for label, amount in channels.most_common(10)],
        "top_products": [{"label": label, "amount": amount} for label, amount in products.most_common(5)],
    }
