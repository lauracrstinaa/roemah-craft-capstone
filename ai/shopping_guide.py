import re

from knowledge import CATALOG, CATALOG_IS_SIMULATION, catalog_price_line

WELCOME = (
    "Halo, Kak! 🌷 Lagi cari hadiah atau mau cek harga? "
    "Kalau masih bingung, coba ketik “buat wisuda, budget 150 ribu”."
)
CHOICE = re.compile(
    r"\b(?:bingung|bimbang|rekomendasi|rekomendasikan|saran|sarankan|pilihin|"
    r"pilihkan|cocok|yang mana|mending|pilih apa|yang (?:pertama|kedua|ketiga))\b"
)
OCCASION = re.compile(r"\b(?:wisuda|ulang tahun|anniversary|graduation|nikahan|pernikahan|hadiah|kado)\b")
THANKS = re.compile(r"(?:terima kasih|makasih|thanks|thank you|tq)(?: (?:kak|min|ya|banyak))*")
AFFIRMATION = re.compile(r"(?:iya|ya|oke|ok|boleh|sip|siap)(?: (?:kak|min|ya|oke))*")
ORDER_QUESTION = re.compile(r"\b(?:cara (?:pesan|pemesanan|order|booking)|cara bayarnya)\b")
PRICE_QUESTION = re.compile(r"\b(?:harga|harganya|berapa|berapaan|varian|tipe|ukuran)\b")
PREFERENCE = re.compile(r"\b(?:mau|pengen|pengin|ingin|lebih suka)\b")
AMOUNT = r"(?:rp\s*)?(?P<value>\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?P<unit>ribu|rb|k|juta|jt)?(?!\w)"
BUDGET = re.compile(r"\b(?:budget|budjet|anggaran|maks(?:imal)?|max|di bawah|under)\s*(?:sekitar\s+)?[:=]?\s*" + AMOUNT)
STANDALONE_AMOUNT = re.compile(AMOUNT)
AMOUNT_WITH_UNIT = re.compile(r"\b(?P<value>\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?P<unit>ribu|rb|k|juta|jt)\b")
GIFT_TYPES = (
    ("bloombox", re.compile(r"\b(?:bloombox|bloom box)\b")),
    ("snack", re.compile(r"\b(?:snack|camilan)\b")),
    ("bunga segar", re.compile(r"\b(?:bunga segar|buket segar)\b")),
    ("artifisial", re.compile(r"\b(?:artifisial|artificial|bunga palsu)\b")),
    ("buket", re.compile(r"\bbuket\b")),
)
GIFT_PRODUCTS = ("bloombox", "buket snack", "buket bunga segar", "buket artifisial", "buket artificial")


def guide_customer(text):
    normalized = " ".join(re.findall(r"\w+", text.casefold()))
    if THANKS.fullmatch(normalized):
        return "Sama-sama, Kak! 🌷 Kalau mau bandingin dua pilihan, kirim nama produknya ya.", "template"
    if AFFIRMATION.fullmatch(normalized):
        return "Sip! Ini buat acara apa, Kak? Kalau sudah ada batas budget, boleh sekalian ditulis.", "template"
    if ORDER_QUESTION.search(normalized):
        return None

    choices = CHOICE.search(normalized)
    occasion = OCCASION.search(normalized)
    kind = next((name for name, pattern in GIFT_TYPES if pattern.search(normalized)), None)
    preference = kind and PREFERENCE.search(normalized)
    budget = BUDGET.search(text.casefold()) or STANDALONE_AMOUNT.fullmatch(text.casefold().strip())
    if not budget and (choices or occasion or preference):
        budget = AMOUNT_WITH_UNIT.search(text.casefold())
    if budget:
        amount = int(re.sub(r"[.,]", "", budget["value"]))
        unit = budget["unit"]
        if unit in {"ribu", "rb", "k"}:
            amount *= 1000
        elif unit in {"juta", "jt"}:
            amount *= 1000000
        if amount < 1000 and unit is None:
            return "Biar pas, Kak, tulis budgetnya lengkap ya. Contohnya “150 ribu” atau “Rp150.000”.", "template"
        return recommend_by_budget(amount, kind, "di bawah" in normalized or "under" in normalized)

    if not (choices or occasion or preference):
        return None
    if kind and PRICE_QUESTION.search(normalized) and not choices:
        return None
    if kind:
        return (
            f"Boleh, Kak, kita cari yang pas untuk {kind} 🌷 Budget maksimalnya berapa? "
            f"Contohnya “{kind}, budget 150 ribu”.",
            "template",
        )
    if occasion:
        return (
            "Boleh, Kak! 🌷 Untuk hadiahnya, lebih suka buket bunga, buket snack, atau Bloombox? "
            "Kalau kasih batas budget juga, aku bisa pilihkan yang masuk katalog.",
            "template",
        )
    return (
        "Santai, Kak, aku bantu pilih 🌷 Ini buat wisuda, ulang tahun, atau hadiah lainnya? "
        "Kalau sudah ada batas budget, tulis juga ya. Contohnya “buat wisuda, budget 150 ribu”.",
        "template",
    )


def recommend_by_budget(amount, kind, strict):
    candidates = {}
    limit = amount - int(strict)
    for item, _, _ in CATALOG:
        product = item["product"].casefold()
        price = item.get("sell_price_online") or 0
        if not product.startswith(GIFT_PRODUCTS) or not 0 < price <= limit:
            continue
        match_product = product.replace("artificial", "artifisial")
        if kind and kind not in match_product:
            continue
        if product not in candidates or price > candidates[product]["sell_price_online"]:
            candidates[product] = item

    budget_label = "Rp" + f"{amount:,}".replace(",", ".")
    if not candidates:
        return (
            f"Di katalog, aku belum menemukan pilihan yang masuk budget {budget_label} itu, Kak. "
            "Mau coba jenis hadiah lain atau cek rentang harga yang berbeda?",
            "template",
        )
    picks = sorted(candidates.values(), key=lambda item: item["sell_price_online"])[:3]
    lines = "\n".join(f"• {catalog_price_line(item)}" for item in picks)
    source = "katalog simulasi" if CATALOG_IS_SIMULATION else "katalog Roemah Craft"
    count_label = "satu pilihan" if len(picks) == 1 else "beberapa pilihan"
    return (
        f"Aku nemu {count_label} di {source} yang masuk budget {budget_label}, Kak 🌷\n"
        f"{lines}\nAda yang menarik? Ketik nama dan variannya untuk cek lagi. Konfirmasi harga dan ketersediaan ke admin ya.",
        "reference",
    )
