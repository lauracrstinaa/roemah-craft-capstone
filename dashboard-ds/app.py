"""
Roemah Craft — Dashboard UMKM (Streamlit + Plotly)

Jalankan:
    pip install -r requirements.txt
    streamlit run app.py

File data `Roemah_Craft_Dataset.xlsx` diletakkan satu folder dengan app.py
(jika file tidak ada, aplikasi menampilkan kolom unggah). Sheet yang dipakai dan nama kolomnya mengikuti file Excel:
    Product_Master, Sales_Transaction, Inventory_Movement, Financial_Transaction
"""
from __future__ import annotations

import html
import io
import math
from zipfile import BadZipFile
from datetime import timedelta
from pathlib import Path

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

# ─────────────────────────────────────────────────────────────────────────────
# Konfigurasi halaman & palet warna
# ─────────────────────────────────────────────────────────────────────────────
st.set_page_config(page_title="Roemah Craft Dashboard", page_icon="🌷", layout="wide", initial_sidebar_state="collapsed")

PINK = "#D4879C"        # dusty pink (warna utama)
PINK_LIGHT = "#FCD7E3"  # latar item aktif / tag
PINK_SOFT = "#FBEFF1"
MAROON = "#7A1F3D"      # aksen & tombol aktif
MAROON_DARK = "#5E1530"
WHITE = "#FFFFFF"       # card
INK = "#2B2227"
GRAY = "#7A7078"        # teks sekunder
LINE = "#EFE3E4"
GREEN = "#3F8F5A"
RED = "#B3342F"
AMBER = "#B7791F"
SAGE = "#6B8F7B"
GOLD = "#C9A24D"
SEQ = [MAROON, PINK, SAGE, GOLD, "#B4637A", "#E8B9C4", "#9C8189", "#4A3B42"]

DATA_FILENAME = "Roemah_Craft_Dataset.xlsx"
MON = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
LEVELS = ["Harian", "Mingguan", "Bulanan"]
PER = {"Harian": "hari", "Mingguan": "minggu", "Bulanan": "bulan"}
TYPE_LABEL = {"Income": "Pemasukan", "Expense": "Pengeluaran", "Initial Capital": "Modal Awal"}
STATUS_ICON = {"Habis": "🔴", "Menipis": "🟠", "Waspada": "🟡", "Aman": "🟢"}
GAP = "1rem"  # jarak kiri/kanan halaman; sama dengan jarak atas navigasi (±16px)
WASPADA_FACTOR = 1.25  # stok ≤ 125% dari minimum_stock dianggap "Waspada"

CSS = f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&display=swap');
@font-face {{
  font-family: 'Fraunces'; font-style: normal; font-weight: 100 900; font-display: swap;
  src: url('app/static/Fraunces.ttf') format('truetype');
}}
/* Fraunces dibuat lebih formal: SOFT 0 (sudut tegas), WONK 0 (tanpa bentuk eksentrik), optical size otomatis */
html, body, .stApp, .stApp button, .stApp input, .stApp textarea {{
  font-family: 'Fraunces', Georgia, 'Times New Roman', serif;
  font-optical-sizing: auto; font-variation-settings: "SOFT" 0, "WONK" 0;
  -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
}}
.stApp {{ background: {WHITE}; color: {INK}; font-size: 15px; font-weight: 400; line-height: 1.5; }}
/* Header bawaan Streamlit (Stop / Deploy / menu) disembunyikan */
[data-testid="stHeader"], [data-testid="stToolbar"], [data-testid="stDecoration"], [data-testid="stStatusWidget"] {{ display: none !important; }}
.block-container, [data-testid="stMainBlockContainer"] {{ padding: 0 {GAP} !important; max-width: 100% !important; }}
[data-testid="stAppViewContainer"], [data-testid="stMain"], section.main {{ padding: 0 !important; }}

/* Sidebar tidak dipakai — navigasi lewat tombol di atas */
section[data-testid="stSidebar"], [data-testid="stSidebarCollapsedControl"], [data-testid="collapsedControl"] {{ display: none !important; }}

/* Navigasi atas: segmented control selebar halaman, tab aktif = pill putih bertulisan maroon */
.st-key-topnav, .st-key-topnav [data-testid="stElementContainer"], .st-key-topnav [data-testid="stButtonGroup"] {{ width: 100% !important; }}
.st-key-topnav [role="radiogroup"] {{
  display: flex !important; width: 100%; gap: 4px; padding: 5px; background: {PINK_LIGHT};
  border: 1px solid #F7C6D8; border-radius: 999px;
}}
.st-key-topnav button[data-variant="segmented_control"] {{
  flex: 1 1 0; min-width: 0; justify-content: center; border: none !important; border-radius: 999px !important;
  background: transparent !important; color: #5B3F4A !important; box-shadow: none !important;
  padding: .7rem 1.2rem; font-size: 1rem; font-weight: 500; letter-spacing: .005em;
}}
.st-key-topnav button[data-variant="segmented_control"] p {{ color: inherit !important; font-weight: inherit; font-size: 1.02rem !important; line-height: 1.3; }}
.st-key-topnav button[data-variant="segmented_control"]:hover {{ background: rgba(255,255,255,.55) !important; }}
.st-key-topnav button[data-variant="segmented_control"][aria-checked="true"] {{
  background: {WHITE} !important; color: {MAROON} !important; font-weight: 600;
  box-shadow: 0 1px 4px rgba(122,31,61,.14) !important;
}}
.nav-line {{ border-bottom: 1px solid {LINE}; margin: .4rem 0 1.2rem 0; }}

/* Judul halaman */
.page-title {{ font-size: 1.85rem; font-weight: 600; letter-spacing: -.015em; line-height: 1.2; color: {INK}; margin: 0; }}
.page-sub {{ color: {GRAY}; font-size: .95rem; font-weight: 400; margin: .3rem 0 1.1rem 0; }}

/* Card (st.container(border=True)) */
[data-testid="stVerticalBlockBorderWrapper"] {{
  background: {WHITE}; border: 1px solid {LINE} !important; border-radius: 16px;
  box-shadow: 0 1px 2px rgba(122,31,61,.04);
}}
.card-title {{ font-weight: 600; font-size: 1.05rem; letter-spacing: -.005em; color: {INK}; margin-bottom: .15rem; }}
.card-sub {{ color: {GRAY}; font-size: .82rem; font-weight: 400; margin-bottom: .5rem; }}

/* KPI */
.kpi-grid {{ display: grid; gap: 14px; margin: .2rem 0 1.1rem 0; }}
@media (max-width: 900px) {{ .kpi-grid {{ grid-template-columns: repeat(2, 1fr) !important; }} }}
.kpi-card {{ background: {WHITE}; border: 1px solid {LINE}; border-radius: 16px; padding: 1rem 1.15rem;
  box-shadow: 0 1px 2px rgba(122,31,61,.04); }}
.kpi-label {{ color: {GRAY}; font-size: .72rem; font-weight: 500; letter-spacing: .07em; text-transform: uppercase; margin-bottom: .4rem; }}
.kpi-value {{ font-size: 1.6rem; font-weight: 600; letter-spacing: -.01em; color: {INK}; line-height: 1.2; }}
.kpi-value.pos {{ color: {GREEN}; }} .kpi-value.neg {{ color: {RED}; }} .kpi-value.warn {{ color: {AMBER}; }}
.kpi-foot {{ font-size: .78rem; font-weight: 400; color: {GRAY}; margin-top: .4rem; min-height: 1.1rem; line-height: 1.4; }}
.delta.good {{ color: {GREEN}; font-weight: 600; }} .delta.bad {{ color: {RED}; font-weight: 600; }}
.delta.flat {{ color: {GRAY}; font-weight: 600; }}

/* Daftar (transaksi terbaru, perlu dibeli) */
.row-item {{ display: flex; justify-content: space-between; align-items: center; gap: 12px;
  padding: .6rem 0; border-bottom: 1px solid {LINE}; font-size: .9rem; }}
.row-item:last-child {{ border-bottom: none; }}
.row-item .sub {{ color: {GRAY}; font-size: .85rem; }}
.amt-pos {{ color: {GREEN}; font-weight: 600; white-space: nowrap; }}
.amt-neg {{ color: {RED}; font-weight: 600; white-space: nowrap; }}
.badge {{ border-radius: 999px; padding: .15rem .7rem; font-size: .75rem; font-weight: 600; letter-spacing: .02em; white-space: nowrap; }}
.badge.Habis {{ background: #F8D7D5; color: {RED}; }}
.badge.Menipis {{ background: #FBEBC0; color: #8A6A00; }}
.badge.Waspada {{ background: #FFF4D6; color: #8A6A00; }}
.empty {{ color: {GRAY}; padding: .8rem 0; }}

/* Widget */
[data-baseweb="tag"] {{ background: {PINK_LIGHT} !important; color: {MAROON} !important; border-radius: 8px !important; }}
[data-baseweb="tag"] span {{ color: {MAROON} !important; }}
.stButton > button, .stDownloadButton > button {{
  background: {MAROON}; color: white; border: none; border-radius: 12px; font-weight: 500; font-size: .92rem; padding: .5rem 1.1rem; }}
.stButton > button:hover, .stDownloadButton > button:hover {{ background: {MAROON_DARK}; color: white; }}
div[data-testid="stWidgetLabel"] p {{ color: {GRAY}; font-size: .8rem; font-weight: 500; letter-spacing: .01em; }}
[data-testid="stDataFrame"] {{ border-radius: 12px; overflow: hidden; }}
</style>
"""


# ─────────────────────────────────────────────────────────────────────────────
# Format & helper umum
# ─────────────────────────────────────────────────────────────────────────────
def rp(v) -> str:
    if v is None or pd.isna(v):
        return "-"
    s = f"{abs(v):,.0f}".replace(",", ".")
    return ("-" if v < 0 else "") + "Rp" + s


def rp_short(v) -> str:
    """Rupiah ringkas untuk label batang (nilai tepat tetap tampil di hover)."""
    if abs(v) >= 1e6:
        return "Rp" + f"{v / 1e6:,.1f}".replace(".", ",") + " jt"
    return rp(v)


def num(v) -> str:
    return f"{v:,.0f}".replace(",", ".")


def pct(v, dec: int = 1) -> str:
    return f"{v:.{dec}f}".replace(".", ",") + "%"


def fmt_date(d) -> str:
    return f"{d.day:02d} {MON[d.month - 1]} {d.year}"


def esc(x) -> str:
    return html.escape(str(x))


def bucket(s: pd.Series, level: str) -> pd.Series:
    if level == "Harian":
        return s.dt.normalize()
    if level == "Mingguan":
        return s.dt.to_period("W").dt.start_time
    return s.dt.to_period("M").dt.start_time


def bucket_range(start, end, level: str) -> pd.DatetimeIndex:
    freq = {"Harian": "D", "Mingguan": "W-MON", "Bulanan": "MS"}[level]
    first = bucket(pd.Series([start]), level).iloc[0]
    last = bucket(pd.Series([end]), level).iloc[0]
    return pd.date_range(first, last, freq=freq)


def bucket_label(d, level: str) -> str:
    if level == "Bulanan":
        return f"{MON[d.month - 1]} {d.year}"
    if level == "Mingguan":
        return f"Minggu {fmt_date(d)}"
    return fmt_date(d)


def time_axis(fig: go.Figure, buckets, level: str, max_ticks: int = 10) -> None:
    """Sumbu-x kategori dengan label Indonesia dan jumlah tick yang dibatasi."""
    labels = [bucket_label(b, level) for b in buckets]
    step = max(1, math.ceil(len(labels) / max_ticks))
    vals = labels[::step]
    short = [v.replace("Minggu ", "") if level == "Mingguan" else v for v in vals]
    if level != "Bulanan":
        short = [" ".join(v.split(" ")[:2]) if len(set(x[-4:] for x in labels)) == 1 else v for v in short]
    fig.update_xaxes(type="category", tickmode="array", tickvals=vals, ticktext=short)


def stock_status(stock: float, minimum: float) -> str:
    if stock <= 0:
        return "Habis"
    if stock <= minimum:
        return "Menipis"
    if stock <= minimum * WASPADA_FACTOR:
        return "Waspada"
    return "Aman"


# ─────────────────────────────────────────────────────────────────────────────
# Data
# ─────────────────────────────────────────────────────────────────────────────
def find_data_bytes() -> tuple[bytes | None, str]:
    up = st.session_state.get("_upload")
    if up is not None:
        return up
    here = Path(__file__).resolve().parent
    candidates = [here / DATA_FILENAME] + sorted(here.glob("*Roemah*Dataset*.xlsx"))
    for p in candidates:
        if p.exists():
            return p.read_bytes(), p.name
    return None, ""


@st.cache_data(show_spinner="Membaca dataset…")
def load_data(raw: bytes) -> dict:
    xl = pd.read_excel(io.BytesIO(raw), sheet_name=None)
    need = ["Product_Master", "Sales_Transaction", "Inventory_Movement", "Financial_Transaction"]
    missing = [n for n in need if n not in xl]
    if missing:
        raise ValueError("Sheet tidak ditemukan: " + ", ".join(missing))
    pm = xl["Product_Master"].copy()
    sales = xl["Sales_Transaction"].copy()
    inv = xl["Inventory_Movement"].copy()
    fin = xl["Financial_Transaction"].copy()
    for df in (sales, inv, fin):
        df["date"] = pd.to_datetime(df["date"])

    # Turunan penjualan (sesuai pola data: amount pemasukan = qty × unit_price_applied − discount)
    sales["gross"] = sales["sales qty"] * sales["unit_price_applied"]
    sales["net"] = sales["gross"] - sales["discount"]
    sales["profit"] = sales["net"] - sales["subtotal buy price"]
    sales["produk_varian"] = sales["product"].fillna("") + sales["variant"].fillna("").map(lambda value: f" — {value}" if value else "")

    pm["item"] = pm["product"].fillna("") + pm["variant"].fillna("").map(lambda value: f" — {value}" if value else "")
    inv_item = pm.set_index("sku")["item"]
    inv["item"] = inv["sku"].map(inv_item)
    inv["group"] = inv["sku"].map(pm.set_index("sku")["group"])
    fin["signed"] = fin["amount"].where(fin["transaction_type"] != "Expense", -fin["amount"])

    dmin = min(sales["date"].min(), inv["date"].min(), fin["date"].min())
    dmax = max(sales["date"].max(), inv["date"].max(), fin["date"].max())
    return {"pm": pm, "sales": sales, "inv": inv, "fin": fin, "dmin": dmin, "dmax": dmax}


def stock_at(pm_tracked: pd.DataFrame, inv: pd.DataFrame, end) -> pd.Series:
    """Stok tiap SKU pada tanggal `end` (stock_after pergerakan terakhir; jika belum ada, opening_stock)."""
    stock = pm_tracked.set_index("sku")["opening_stock"].astype(float)
    last = (
        inv[inv["date"] <= end].sort_values(["date", "movement_id"]).groupby("sku").tail(1).set_index("sku")["stock_after"]
    )
    stock.update(last.astype(float))
    return stock


def cash_at(fin: pd.DataFrame, end) -> float:
    sub = fin[fin["date"] <= end]
    return float(sub.sort_values(["date", "transaction_id"]).iloc[-1]["cash_balance"]) if len(sub) else 0.0


# ─────────────────────────────────────────────────────────────────────────────
# Komponen UI
# ─────────────────────────────────────────────────────────────────────────────
def page_header(title: str, subtitle: str) -> None:
    st.markdown(f'<div class="page-title">{esc(title)}</div><div class="page-sub">{esc(subtitle)}</div>', unsafe_allow_html=True)


def delta_html(cur, prev, up_good: bool = True) -> str:
    if prev is None or pd.isna(prev) or prev == 0:
        return ""
    ch = (cur - prev) / abs(prev) * 100
    if abs(ch) < 0.05:
        return '<span class="delta flat">• 0%</span> vs periode sebelumnya'
    good = (ch > 0) == up_good
    arrow = "▲" if ch > 0 else "▼"
    return f'<span class="delta {"good" if good else "bad"}">{arrow} {pct(abs(ch))}</span> vs periode sebelumnya'


def kpi_cards(items: list[dict]) -> None:
    cols = len(items) if len(items) <= 5 else 3
    cards = []
    for it in items:
        foot = it.get("foot") or ""
        cls = it.get("tone", "")
        cards.append(
            f'<div class="kpi-card"><div class="kpi-label">{esc(it["label"])}</div>'
            f'<div class="kpi-value {cls}">{esc(it["value"])}</div><div class="kpi-foot">{foot}</div></div>'
        )
    st.markdown(f'<div class="kpi-grid" style="grid-template-columns: repeat({cols}, 1fr)">' + "".join(cards) + "</div>",
                unsafe_allow_html=True)


def card_title(title: str, sub: str = "") -> None:
    st.markdown(
        f'<div class="card-title">{esc(title)}</div>' + (f'<div class="card-sub">{esc(sub)}</div>' if sub else ""),
        unsafe_allow_html=True,
    )


def date_filter(key: str, label: str = "Rentang tanggal") -> tuple[pd.Timestamp, pd.Timestamp]:
    lo, hi = D["dmin"].date(), D["dmax"].date()
    kw = {} if key in st.session_state else {"value": (lo, hi)}
    v = st.date_input(label, min_value=lo, max_value=hi, key=key, format="DD/MM/YYYY", **kw)
    if isinstance(v, (tuple, list)):
        if len(v) == 2:
            s, e = v
        elif len(v) == 1:
            s = e = v[0]
        else:
            s, e = lo, hi
    else:
        s = e = v
    return pd.Timestamp(s), pd.Timestamp(e)


def multi(label: str, options: list, key: str, default: list | None = None, fmt=None):
    """Multiselect: kosong = semua. Menjaga pilihan lama tetap valid saat opsi berubah."""
    if key in st.session_state:
        st.session_state[key] = [x for x in st.session_state[key] if x in options]
    kwargs = {"format_func": fmt} if fmt else {}
    if default is not None and key not in st.session_state:
        kwargs["default"] = default
    return st.multiselect(label, options, key=key, placeholder="Semua", **kwargs)


def show(fig: go.Figure, key: str) -> None:
    cfg = {"displayModeBar": False}
    try:
        st.plotly_chart(fig, width="stretch", config=cfg, key=f"chart_{key}")
    except TypeError:
        st.plotly_chart(fig, use_container_width=True, config=cfg, key=f"chart_{key}")


def show_df(df: pd.DataFrame, key: str, height: int | None = None, **kw) -> None:
    args = {"hide_index": True, "key": f"table_{key}", **kw}
    if height:
        args["height"] = height
    try:
        st.dataframe(df, width="stretch", **args)
    except TypeError:
        st.dataframe(df, use_container_width=True, **args)


def style_fig(fig: go.Figure, height: int = 330, legend: bool = True) -> go.Figure:
    fig.update_layout(
        height=height,
        margin=dict(l=4, r=4, t=28 if legend else 8, b=4),
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        font=dict(family="Fraunces, Georgia, 'Times New Roman', serif", color=INK, size=13),
        colorway=SEQ,
        separators=",.",
        hoverlabel=dict(bgcolor=WHITE, bordercolor=LINE, font_size=12),
        showlegend=legend,
        legend=dict(orientation="h", y=1.14, x=0, bgcolor="rgba(0,0,0,0)", font=dict(color=GRAY)),
    )
    fig.update_xaxes(showgrid=False, linecolor=LINE, tickfont=dict(color=GRAY))
    fig.update_yaxes(gridcolor=LINE, zeroline=False, tickfont=dict(color=GRAY))
    return fig


def jt_axis(fig: go.Figure) -> None:
    """Sumbu uang dalam juta rupiah agar ringkas (nilai tepat tampil di hover)."""
    fig.update_yaxes(tickprefix="Rp", ticksuffix=" jt", tickformat=",.2~f")


def horizontal_bar(labels, values, key: str, money: bool = True, color: str = MAROON, height: int | None = None,
                   unit: str = "") -> None:
    labels, values = list(labels)[::-1], list(values)[::-1]
    text = [rp_short(v) if money else f"{num(v)}{unit}" for v in values]
    fig = go.Figure(go.Bar(
        x=values, y=labels, orientation="h", marker_color=color, text=text, textposition="outside",
        cliponaxis=False, hovertemplate="%{y}<br>" + ("Rp%{x:,.0f}" if money else "%{x:,.0f}" + unit) + "<extra></extra>",
    ))
    style_fig(fig, height or max(240, 34 * len(labels) + 40), legend=False)
    fig.update_xaxes(visible=False, range=[0, max(values) * 1.6 if values and max(values) > 0 else 1])
    fig.update_yaxes(showgrid=False, automargin=True)
    show(fig, key)


CHANNEL_COLOR = {"Online": PINK, "POS": MAROON}


def donut(labels, values, key: str, height: int = 280, money: bool = True, color_map: dict | None = None) -> None:
    colors = [color_map.get(x, SEQ[i % len(SEQ)]) for i, x in enumerate(labels)] if color_map else SEQ
    fig = go.Figure(go.Pie(
        labels=labels, values=values, hole=0.62, sort=False, textinfo="percent", textfont=dict(color="white", size=12),
        marker=dict(colors=colors, line=dict(color=WHITE, width=2)),
        hovertemplate="%{label}<br>" + ("Rp%{value:,.0f}" if money else "%{value:,.0f}") + " (%{percent})<extra></extra>",
    ))
    style_fig(fig, height, legend=True)
    fig.update_layout(legend=dict(orientation="v", y=0.5, x=1.0, font=dict(color=INK)), margin=dict(l=4, r=4, t=8, b=4))
    show(fig, key)


def empty_state(msg: str = "Tidak ada data untuk kombinasi filter ini. Coba ubah filter.") -> None:
    st.info(msg, icon="🔎")


# ─────────────────────────────────────────────────────────────────────────────
# Halaman 1 — Business Overview
# ─────────────────────────────────────────────────────────────────────────────
def page_overview() -> None:
    page_header("Ringkasan Bisnis", "Ringkasan kinerja bisnis Roemah Craft: saldo, pendapatan, pengeluaran, dan tren.")
    fin, sales, inv, pm = D["fin"], D["sales"], D["inv"], D["pm"]

    with st.container(border=True):
        c1, c2, _ = st.columns([1.4, 1.2, 2.4])
        with c1:
            s, e = date_filter("ov_date")
        with c2:
            level = st.selectbox("Agregasi tren", LEVELS, key="ov_level", **({} if "ov_level" in st.session_state else {"index": 2}))

    cur = fin[(fin["date"] >= s) & (fin["date"] <= e)]
    if cur.empty:
        return empty_state()
    n_days = (e - s).days + 1
    pv = (s - timedelta(days=n_days), s - timedelta(days=1))
    has_prev = pv[0] >= D["dmin"]
    prev = fin[(fin["date"] >= pv[0]) & (fin["date"] <= pv[1])] if has_prev else None

    inc = cur.loc[cur["transaction_type"] == "Income", "amount"].sum()
    exp = cur.loc[cur["transaction_type"] == "Expense", "amount"].sum()
    net = inc - exp
    inc_p = prev.loc[prev["transaction_type"] == "Income", "amount"].sum() if has_prev else None
    exp_p = prev.loc[prev["transaction_type"] == "Expense", "amount"].sum() if has_prev else None
    net_p = (inc_p - exp_p) if has_prev else None

    saldo_end = cash_at(fin, e)
    saldo_start = cash_at(fin, s - timedelta(days=1)) if s > D["dmin"] else None

    sales_c = sales[(sales["transaction_status"] == "Completed") & (sales["date"] >= s) & (sales["date"] <= e)]
    sales_p = (sales[(sales["transaction_status"] == "Completed") & (sales["date"] >= pv[0]) & (sales["date"] <= pv[1])]
               if has_prev else None)

    tracked = pm[pm["track inventory"] == "Yes"]
    stk = stock_at(tracked, inv, e)
    status = pd.Series({k: stock_status(stk[k], m) for k, m in tracked.set_index("sku")["minimum_stock"].items()})
    n_low = int(status.isin(["Habis", "Menipis"]).sum())
    n_warn = int((status == "Waspada").sum())

    margin = (net / inc * 100) if inc else 0
    kpi_cards([
        {"label": "Saldo kas", "value": rp(saldo_end),
         "foot": delta_html(saldo_end, saldo_start) .replace("vs periode sebelumnya", "vs awal periode") if saldo_start else "Saldo akhir periode"},
        {"label": "Total pendapatan", "value": rp(inc), "foot": delta_html(inc, inc_p)},
        {"label": "Total pengeluaran", "value": rp(exp), "foot": delta_html(exp, exp_p, up_good=False)},
        {"label": "Laba bersih", "value": rp(net), "tone": "pos" if net >= 0 else "neg",
         "foot": (delta_html(net, net_p) or "") + (f"<br>Margin {pct(margin)}" if inc else "")},
        {"label": "Transaksi penjualan", "value": num(len(sales_c)),
         "foot": delta_html(len(sales_c), len(sales_p) if has_prev else None)},
        {"label": "Stok menipis", "value": f"{n_low} item", "tone": "warn" if n_low else "",
         "foot": f"{n_warn} item mendekati batas minimum"},
    ])

    # Tren pendapatan vs pengeluaran vs laba
    b = cur[cur["transaction_type"].isin(["Income", "Expense"])].copy()
    b["bucket"] = bucket(b["date"], level)
    piv = b.pivot_table(index="bucket", columns="transaction_type", values="amount", aggfunc="sum", fill_value=0)
    idx = bucket_range(s, e, level)
    piv = piv.reindex(idx, fill_value=0)
    for col in ("Income", "Expense"):
        if col not in piv:
            piv[col] = 0
    piv["Net"] = piv["Income"] - piv["Expense"]
    labels = [bucket_label(d, level) for d in piv.index]

    left, right = st.columns([1.55, 1])
    with left, st.container(border=True):
        card_title("Tren pendapatan, pengeluaran & laba", f"Per {PER[level]} — dalam juta rupiah")
        fig = go.Figure()
        fig.add_bar(x=labels, y=piv["Income"] / 1e6, name="Pendapatan", marker_color=PINK, customdata=piv["Income"],
                    hovertemplate="Rp%{customdata:,.0f}<extra></extra>")
        fig.add_bar(x=labels, y=piv["Expense"] / 1e6, name="Pengeluaran", marker_color=MAROON, customdata=piv["Expense"],
                    hovertemplate="Rp%{customdata:,.0f}<extra></extra>")
        fig.add_scatter(x=labels, y=piv["Net"] / 1e6, name="Laba", mode="lines+markers" if len(labels) <= 40 else "lines",
                        line=dict(color=SAGE, width=2.5), customdata=piv["Net"], hovertemplate="Rp%{customdata:,.0f}<extra></extra>")
        style_fig(fig, 340)
        fig.update_layout(barmode="group", hovermode="x unified", bargap=0.25)
        jt_axis(fig)
        time_axis(fig, piv.index, level)
        show(fig, "ov_trend")
    with right, st.container(border=True):
        card_title("Pendapatan per kategori", "Dari transaksi keuangan")
        inc_cat = cur[cur["transaction_type"] == "Income"].groupby("category")["amount"].sum().sort_values(ascending=False)
        if inc_cat.empty:
            st.markdown('<div class="empty">Belum ada pendapatan pada periode ini.</div>', unsafe_allow_html=True)
        else:
            donut(inc_cat.index, inc_cat.values, "ov_inc_cat", 340)

    left, right = st.columns([1.55, 1])
    with left, st.container(border=True):
        card_title("Saldo kas", "Saldo berjalan setelah setiap hari transaksi")
        daily = cur.sort_values(["date", "transaction_id"]).groupby("date")["cash_balance"].last()
        fig = go.Figure(go.Scatter(
            x=[fmt_date(d) for d in daily.index], y=daily.values / 1e6, mode="lines", line=dict(color=MAROON, width=2.5),
            fill="tozeroy", fillcolor="rgba(212,135,156,.25)", customdata=daily.values,
            hovertemplate="Rp%{customdata:,.0f}<extra></extra>", name="Saldo kas"))
        style_fig(fig, 280, legend=False)
        fig.update_layout(hovermode="x unified")
        jt_axis(fig)
        time_axis(fig, daily.index, "Harian", max_ticks=7)
        fig.update_xaxes(tickangle=0)
        show(fig, "ov_saldo")
    with right, st.container(border=True):
        card_title("Pengeluaran terbesar", "5 kategori teratas")
        exp_cat = cur[cur["transaction_type"] == "Expense"].groupby("category")["amount"].sum().sort_values(ascending=False).head(5)
        if exp_cat.empty:
            st.markdown('<div class="empty">Belum ada pengeluaran pada periode ini.</div>', unsafe_allow_html=True)
        else:
            horizontal_bar(exp_cat.index, exp_cat.values, "ov_exp_cat", color=MAROON, height=280)

    c1, c2, c3 = st.columns([1, 1, 1])
    with c1, st.container(border=True):
        card_title("Produk terlaris", "Top 5 berdasarkan pendapatan (transaksi Completed)")
        top = sales_c.groupby("product")["net"].sum().sort_values(ascending=False).head(5)
        if top.empty:
            st.markdown('<div class="empty">Belum ada penjualan pada periode ini.</div>', unsafe_allow_html=True)
        else:
            horizontal_bar(top.index, top.values, "ov_top", color=PINK, height=300)
    with c2, st.container(border=True):
        card_title("Perlu segera dibeli", f"Stok per {fmt_date(e)}")
        t = tracked.assign(stok=tracked["sku"].map(stk), status=tracked["sku"].map(status))
        t = t[t["status"] != "Aman"].assign(rasio=lambda x: x["stok"] / x["minimum_stock"].where(x["minimum_stock"] > 0)).sort_values("rasio")
        if t.empty:
            st.markdown('<div class="empty">Semua stok dalam kondisi aman 🌷</div>', unsafe_allow_html=True)
        else:
            rows = "".join(
                f'<div class="row-item"><div>{esc(r["product"])} <span class="sub">({num(r["stok"])}/{num(r["minimum_stock"])} {esc(r["unit"])})</span></div>'
                f'<span class="badge {r["status"]}">{r["status"]}</span></div>' for _, r in t.head(6).iterrows())
            st.markdown(rows, unsafe_allow_html=True)
    with c3, st.container(border=True):
        card_title("5 transaksi terakhir", "Transaksi keuangan terbaru pada periode")
        last = cur[cur["transaction_type"].isin(["Income", "Expense"])].sort_values(["date", "transaction_id"], ascending=False).head(5)
        rows = ""
        for _, r in last.iterrows():
            sign, cls = ("+", "amt-pos") if r["transaction_type"] == "Income" else ("-", "amt-neg")
            rows += (f'<div class="row-item"><div>{r["date"]:%Y-%m-%d} · {esc(r["category"])}</div>'
                     f'<span class="{cls}">{sign}{rp(r["amount"])}</span></div>')
        st.markdown(rows or '<div class="empty">Tidak ada transaksi.</div>', unsafe_allow_html=True)


# ─────────────────────────────────────────────────────────────────────────────
# Halaman 2 — Inventory
# ─────────────────────────────────────────────────────────────────────────────
def page_inventory() -> None:
    page_header("Stok", "Posisi stok, pergerakan masuk/keluar, dan item yang perlu segera dibeli.")
    pm, inv = D["pm"], D["inv"]
    tracked_all = pm[pm["track inventory"] == "Yes"]

    with st.container(border=True):
        c1, c2, c3, c4 = st.columns([1.3, 1.1, 1.5, 1.3])
        with c1:
            s, e = date_filter("iv_date")
        with c2:
            groups = multi("Kategori", sorted(tracked_all["group"].unique()), "iv_group")
        base = tracked_all[tracked_all["group"].isin(groups)] if groups else tracked_all
        with c3:
            prods = multi("Produk", sorted(base["product"].unique()), "iv_prod")
        with c4:
            mtypes = multi("Jenis pergerakan", sorted(inv["movement_type"].unique()), "iv_mtype")

    items = base[base["product"].isin(prods)] if prods else base
    if items.empty:
        return empty_state()
    skus = set(items["sku"])

    stk = stock_at(items, inv, e)
    items = items.assign(stok=items["sku"].map(stk))
    items["status"] = [stock_status(a, b) for a, b in zip(items["stok"], items["minimum_stock"])]
    items["rasio"] = (items["stok"] / items["minimum_stock"].where(items["minimum_stock"] > 0) * 100).fillna(0)

    mv = inv[inv["sku"].isin(skus) & (inv["date"] >= s) & (inv["date"] <= e)]
    mv_all = mv
    if mtypes:
        mv = mv[mv["movement_type"].isin(mtypes)]

    n_in = mv[mv["movement_type"] == "Stock In"]
    n_out = mv[mv["movement_type"] == "Stock Out"]
    waste = mv[mv["source"] == "Susut/Rusak"]
    units = items["unit"].unique()
    one_unit = len(units) == 1
    unit_txt = f" {units[0]}" if one_unit else ""

    def foot(q: float) -> str:
        return f"Total {num(abs(q))}{unit_txt}" if one_unit else "Satuan beragam (lihat grafik per item)"

    n_low = int(items["status"].isin(["Habis", "Menipis"]).sum())
    n_warn = int((items["status"] == "Waspada").sum())
    kpi_cards([
        {"label": "Item dilacak", "value": num(len(items)), "foot": f"{items['group'].nunique()} kategori"},
        {"label": "Stok menipis", "value": f"{n_low} item", "tone": "warn" if n_low else "",
         "foot": f"{n_warn} item mendekati batas (≤ {int(WASPADA_FACTOR * 100)}% minimum)"},
        {"label": "Stok masuk", "value": f"{num(len(n_in))} kali", "foot": foot(n_in["quantity"].sum())},
        {"label": "Stok keluar", "value": f"{num(len(n_out))} kali", "foot": foot(n_out["quantity"].sum())},
        {"label": "Susut / rusak", "value": f"{num(len(waste))} kali", "foot": foot(waste["quantity"].sum())},
    ])

    left, right = st.columns([1.35, 1])
    with left, st.container(border=True):
        card_title("Level stok vs batas minimum", f"Stok per {fmt_date(e)} sebagai % dari minimum_stock (100% = batas minimum)")
        d = items.sort_values("rasio")
        colors = {"Habis": RED, "Menipis": "#E08A3C", "Waspada": GOLD, "Aman": SAGE}
        fig = go.Figure(go.Bar(
            x=d["rasio"], y=d["item"], orientation="h", marker_color=[colors[x] for x in d["status"]],
            customdata=list(zip(d["stok"], d["minimum_stock"], d["unit"], d["status"])),
            hovertemplate="%{y}<br>Stok %{customdata[0]:,.0f} %{customdata[2]} · minimum %{customdata[1]:,.0f}"
                          "<br>Status: %{customdata[3]}<extra></extra>"))
        fig.add_vline(x=100, line_dash="dash", line_color=MAROON, annotation_text="Minimum", annotation_font_color=MAROON)
        style_fig(fig, max(300, 30 * len(d) + 60), legend=False)
        fig.update_xaxes(ticksuffix="%", tickformat=",.0f")
        fig.update_yaxes(showgrid=False, automargin=True)
        show(fig, "iv_level")
    with right, st.container(border=True):
        card_title("Perlu segera dibeli", "Item dengan status selain Aman")
        t = items[items["status"] != "Aman"].sort_values("rasio")
        if t.empty:
            st.markdown('<div class="empty">Semua stok dalam kondisi aman 🌷</div>', unsafe_allow_html=True)
        else:
            rows = "".join(
                f'<div class="row-item"><div>{esc(r["product"])} <span class="sub">({num(r["stok"])}/{num(r["minimum_stock"])} {esc(r["unit"])})</span></div>'
                f'<span class="badge {r["status"]}">{r["status"]}</span></div>' for _, r in t.iterrows())
            st.markdown(rows, unsafe_allow_html=True)

    # Pergerakan stok
    with st.container(border=True):
        h1, h2 = st.columns([3, 1])
        with h1:
            qty_mode = one_unit
            card_title("Stok masuk vs stok keluar", "Kuantitas per periode" if qty_mode else "Frekuensi pergerakan per periode (satuan item berbeda)")
        with h2:
            level = st.selectbox("Agregasi", LEVELS, key="iv_level", **({} if "iv_level" in st.session_state else {"index": 2}), label_visibility="collapsed")
        m = mv[mv["movement_type"].isin(["Stock In", "Stock Out"])].copy()
        if m.empty:
            st.markdown('<div class="empty">Tidak ada pergerakan stok pada filter ini.</div>', unsafe_allow_html=True)
        else:
            m["bucket"] = bucket(m["date"], level)
            m["val"] = m["quantity"].abs() if qty_mode else 1
            piv = m.pivot_table(index="bucket", columns="movement_type", values="val", aggfunc="sum", fill_value=0)
            piv = piv.reindex(bucket_range(s, e, level), fill_value=0)
            for col in ("Stock In", "Stock Out"):
                if col not in piv:
                    piv[col] = 0
            labels = [bucket_label(d, level) for d in piv.index]
            fig = go.Figure()
            fig.add_bar(x=labels, y=piv["Stock In"], name="Stok masuk", marker_color=PINK)
            fig.add_bar(x=labels, y=piv["Stock Out"], name="Stok keluar", marker_color=MAROON)
            style_fig(fig, 320)
            fig.update_layout(barmode="group", hovermode="x unified", bargap=0.25)
            fig.update_yaxes(tickformat=",.0f", title_text=("Kuantitas" + unit_txt) if qty_mode else "Jumlah pergerakan")
            time_axis(fig, piv.index, level)
            show(fig, "iv_move")

    left, right = st.columns([1, 1.35])
    with left, st.container(border=True):
        card_title("Pergerakan menurut sumber", "Jumlah pergerakan stok")
        src = mv.groupby("source").size().sort_values(ascending=False)
        if src.empty:
            st.markdown('<div class="empty">Tidak ada pergerakan.</div>', unsafe_allow_html=True)
        else:
            donut(src.index, src.values, "iv_src", 300, money=False)
    with right, st.container(border=True):
        card_title("Riwayat stok per item", "Stok setelah tiap pergerakan")
        names = items.sort_values("item")[["sku", "item"]]
        pick = st.selectbox("Item", names["sku"].tolist(), format_func=lambda k: names.set_index("sku").loc[k, "item"],
                            key="iv_pick", label_visibility="collapsed")
        h = inv[(inv["sku"] == pick) & (inv["date"] >= s) & (inv["date"] <= e)].sort_values(["date", "movement_id"])
        row = items[items["sku"] == pick].iloc[0]
        if h.empty:
            st.markdown('<div class="empty">Tidak ada pergerakan pada periode ini.</div>', unsafe_allow_html=True)
        else:
            fig = go.Figure(go.Scatter(
                x=h["date"], y=h["stock_after"], mode="lines", line=dict(color=MAROON, width=2.2, shape="hv"),
                customdata=list(zip(h["movement_type"], h["source"], h["quantity"])),
                hovertemplate="%{x|%d/%m/%Y}<br>Stok %{y:,.0f} " + row["unit"] + "<br>%{customdata[1]} (%{customdata[2]:+,.0f})<extra></extra>"))
            fig.add_hline(y=row["minimum_stock"], line_dash="dash", line_color=GOLD, annotation_text="Minimum",
                          annotation_font_color=AMBER)
            style_fig(fig, 300, legend=False)
            fig.update_yaxes(title_text=row["unit"], tickformat=",.0f")
            show(fig, "iv_hist")

    with st.container(border=True):
        card_title("Daftar stok", f"Posisi per {fmt_date(e)}")
        tbl = items.sort_values("rasio")[["item", "group", "stok", "minimum_stock", "unit", "status"]].copy()
        tbl["status"] = tbl["status"].map(lambda x: f"{STATUS_ICON[x]} {x}")
        tbl["stok"] = tbl["stok"].map(num)
        tbl["minimum_stock"] = tbl["minimum_stock"].map(num)
        tbl.columns = ["Item", "Kategori", "Stok", "Minimum", "Satuan", "Status"]
        show_df(tbl, "iv_table", height=min(600, 38 * (len(tbl) + 1) + 4))

    with st.container(border=True):
        card_title("Detail pergerakan stok", "Sesuai filter")
        det = mv.sort_values(["date", "movement_id"], ascending=False)[
            ["movement_id", "date", "item", "movement_type", "quantity", "stock_before", "stock_after", "unit", "source", "reference_id"]]
        show_df(det.assign(date=det["date"].dt.strftime("%Y-%m-%d")), "iv_detail", height=320)
        st.download_button("Unduh CSV", det.to_csv(index=False).encode("utf-8"), "pergerakan_stok.csv", "text/csv", key="iv_dl")


# ─────────────────────────────────────────────────────────────────────────────
# Halaman 3 — Sales
# ─────────────────────────────────────────────────────────────────────────────
def page_sales() -> None:
    page_header("Penjualan", "Tren penjualan, produk terlaris, dan distribusi transaksi.")
    sales = D["sales"]

    with st.container(border=True):
        c1, c2, c3, c4, c5 = st.columns([1.5, 1.1, 1.4, 1, 1.2])
        with c1:
            s, e = date_filter("sl_date")
        with c2:
            groups = multi("Kategori", sorted(sales["group"].unique()), "sl_group")
        pool = sales[sales["group"].isin(groups)] if groups else sales
        with c3:
            prods = multi("Produk", sorted(pool["product"].unique()), "sl_prod")
        with c4:
            chans = multi("Kanal", sorted(sales["sales_channel"].unique()), "sl_chan")
        with c5:
            stats = multi("Status", ["Completed", "Refunded", "Cancelled"], "sl_status", default=["Completed"])

    base = pool[pool["product"].isin(prods)] if prods else pool
    if chans:
        base = base[base["sales_channel"].isin(chans)]
    base_nostatus = base[(base["date"] >= s) & (base["date"] <= e)]
    if stats:
        base = base[base["transaction_status"].isin(stats)]
    cur = base[(base["date"] >= s) & (base["date"] <= e)]
    if cur.empty:
        return empty_state()
    n_days = (e - s).days + 1
    pv = (s - timedelta(days=n_days), s - timedelta(days=1))
    has_prev = pv[0] >= D["dmin"]
    prev = base[(base["date"] >= pv[0]) & (base["date"] <= pv[1])] if has_prev else None

    def tot(df, col):
        return df[col].sum() if df is not None else None

    rev, prof, disc = tot(cur, "net"), tot(cur, "profit"), tot(cur, "discount")
    qty, n_tx = tot(cur, "sales qty"), len(cur)
    aov = rev / n_tx
    kpi_cards([
        {"label": "Total penjualan", "value": rp(rev), "foot": delta_html(rev, tot(prev, "net"))},
        {"label": "Jumlah transaksi", "value": num(n_tx), "foot": delta_html(n_tx, len(prev) if has_prev else None)},
        {"label": "Unit terjual", "value": num(qty), "foot": delta_html(qty, tot(prev, "sales qty"))},
        {"label": "Rata-rata per transaksi", "value": rp(aov),
         "foot": delta_html(aov, (tot(prev, "net") / len(prev)) if has_prev and len(prev) else None)},
        {"label": "Laba kotor", "value": rp(prof), "tone": "pos" if prof >= 0 else "neg",
         "foot": f"Margin {pct(prof / rev * 100)}" if rev else ""},
        {"label": "Total diskon", "value": rp(disc), "foot": f"{num(int((cur['promotion_flag'] == 1).sum()))} transaksi berpromo"},
    ])

    with st.container(border=True):
        h1, h2 = st.columns([3, 1])
        with h1:
            card_title("Tren penjualan", "Penjualan bersih per kanal (juta rupiah) dan jumlah transaksi")
        with h2:
            level = st.selectbox("Agregasi", LEVELS, key="sl_level", **({} if "sl_level" in st.session_state else {"index": 2}), label_visibility="collapsed")
        b = cur.assign(bucket=bucket(cur["date"], level))
        idx = bucket_range(s, e, level)
        piv = b.pivot_table(index="bucket", columns="sales_channel", values="net", aggfunc="sum", fill_value=0).reindex(idx, fill_value=0)
        cnt = b.groupby("bucket").size().reindex(idx, fill_value=0)
        labels = [bucket_label(d, level) for d in idx]
        fig = go.Figure()
        for ch, colr in (("Online", PINK), ("POS", MAROON)):
            if ch in piv:
                fig.add_bar(x=labels, y=piv[ch] / 1e6, name=ch, marker_color=colr, customdata=piv[ch],
                            hovertemplate="Rp%{customdata:,.0f}<extra></extra>")
        fig.add_scatter(x=labels, y=cnt.values, name="Jumlah transaksi", yaxis="y2", mode="lines",
                        line=dict(color=GOLD, width=2.2), hovertemplate="%{y:,.0f}<extra></extra>")
        style_fig(fig, 340)
        fig.update_layout(barmode="stack", hovermode="x unified", bargap=0.25,
                          yaxis2=dict(overlaying="y", side="right", showgrid=False, tickformat=",.0f", tickfont=dict(color=GRAY)))
        fig.update_layout(yaxis=dict(tickprefix="Rp", ticksuffix=" jt", tickformat=",.2~f"))
        time_axis(fig, idx, level)
        show(fig, "sl_trend")

    left, right = st.columns([1.35, 1])
    with left, st.container(border=True):
        card_title("Produk terlaris")
        o1, o2, o3 = st.columns([1.5, 1.1, 1.2])
        with o1:
            metric = st.radio("Urutkan", ["Pendapatan", "Unit terjual"], horizontal=True, key="sl_metric", label_visibility="collapsed")
        with o2:
            lvl = st.radio("Level", ["Produk", "Varian"], horizontal=True, key="sl_lvl", label_visibility="collapsed")
        with o3:
            topn = st.slider("Top", 3, 15, key="sl_topn", **({} if "sl_topn" in st.session_state else {"value": 8}), label_visibility="collapsed")
        col = "product" if lvl == "Produk" else "produk_varian"
        agg = cur.groupby(col).agg(net=("net", "sum"), qty=("sales qty", "sum"))
        key_col = "net" if metric == "Pendapatan" else "qty"
        top = agg.sort_values(key_col, ascending=False).head(topn)
        horizontal_bar(top.index, top[key_col].values, "sl_top", money=(metric == "Pendapatan"), color=MAROON,
                       unit=" unit", height=max(260, 34 * len(top) + 40))
    with right, st.container(border=True):
        card_title("Penjualan per kategori", "Porsi pendapatan bersih")
        g = cur.groupby("group")["net"].sum().sort_values(ascending=False)
        donut(g.index, g.values, "sl_group_donut", 330)

    c1, c2, c3 = st.columns(3)
    with c1, st.container(border=True):
        card_title("Distribusi kanal", "Porsi pendapatan bersih")
        ch = cur.groupby("sales_channel")["net"].sum()
        donut(ch.index, ch.values, "sl_chan_donut", 260, color_map=CHANNEL_COLOR)
    with c2, st.container(border=True):
        card_title("Distribusi status transaksi", "Jumlah transaksi (tanpa filter status)")
        stc = base_nostatus.groupby("transaction_status").size().reindex(["Completed", "Refunded", "Cancelled"]).dropna()
        fig = go.Figure(go.Bar(x=stc.index, y=stc.values, marker_color=[{"Completed": SAGE, "Refunded": GOLD, "Cancelled": MAROON}[k] for k in stc.index],
                               text=[num(v) for v in stc.values], textposition="outside", cliponaxis=False,
                               hovertemplate="%{x}: %{y:,.0f} transaksi<extra></extra>"))
        style_fig(fig, 260, legend=False)
        fig.update_yaxes(visible=False, range=[0, stc.max() * 1.2 if len(stc) else 1])
        show(fig, "sl_status")
    with c3, st.container(border=True):
        card_title("Penjualan per hari", "Total penjualan bersih (juta rupiah)")
        wd = cur.groupby(cur["date"].dt.dayofweek)["net"].sum().reindex(range(7), fill_value=0)
        fig = go.Figure(go.Bar(x=HARI, y=wd.values / 1e6, marker_color=PINK, customdata=wd.values,
                               hovertemplate="%{x}<br>Rp%{customdata:,.0f}<extra></extra>"))
        style_fig(fig, 260, legend=False)
        jt_axis(fig)
        show(fig, "sl_weekday")

    with st.container(border=True):
        card_title("Distribusi nilai transaksi", "Sebaran nilai bersih per transaksi (Rp ribu)")
        fig = go.Figure(go.Histogram(x=cur["net"] / 1e3, nbinsx=30, marker_color=PINK, marker_line=dict(color=WHITE, width=1),
                                     hovertemplate="Rp%{x:,.0f} rb<br>%{y:,.0f} transaksi<extra></extra>"))
        style_fig(fig, 280, legend=False)
        fig.update_xaxes(title_text="Nilai transaksi (Rp ribu)", tickformat=",.0f")
        fig.update_yaxes(title_text="Jumlah transaksi", tickformat=",.0f")
        show(fig, "sl_hist")

    with st.container(border=True):
        card_title("Detail transaksi", "Sesuai filter")
        det = cur.sort_values(["date", "transaction_id"], ascending=False)[
            ["transaction_id", "date", "product", "variant", "group", "sales_channel", "sales qty", "unit_price_applied",
             "discount", "net", "transaction_status"]]
        view = det.assign(date=det["date"].dt.strftime("%Y-%m-%d"))
        for c in ("unit_price_applied", "discount", "net"):
            view[c] = view[c].map(rp)
        show_df(view, "sl_detail", height=320)
        st.download_button("Unduh CSV", det.to_csv(index=False).encode("utf-8"), "detail_penjualan.csv", "text/csv", key="sl_dl")


# ─────────────────────────────────────────────────────────────────────────────
# Halaman 4 — Finance
# ─────────────────────────────────────────────────────────────────────────────
def page_finance() -> None:
    page_header("Keuangan", "Ringkasan pemasukan, pengeluaran, dan saldo keuangan.")
    fin = D["fin"]

    with st.container(border=True):
        c1, c2, c3, c4 = st.columns([1.5, 1.2, 1.5, 1.2])
        with c1:
            s, e = date_filter("fn_date")
        with c2:
            types = multi("Jenis transaksi", ["Income", "Expense", "Initial Capital"], "fn_type", fmt=lambda x: TYPE_LABEL[x])
        pool = fin[fin["transaction_type"].isin(types)] if types else fin
        with c3:
            cats = multi("Kategori", sorted(pool["category"].unique()), "fn_cat")
        with c4:
            pays = multi("Metode pembayaran", sorted(fin["payment_method"].unique()), "fn_pay")

    base = pool[pool["category"].isin(cats)] if cats else pool
    if pays:
        base = base[base["payment_method"].isin(pays)]
    cur = base[(base["date"] >= s) & (base["date"] <= e)]
    if cur.empty:
        return empty_state()
    n_days = (e - s).days + 1
    pv = (s - timedelta(days=n_days), s - timedelta(days=1))
    has_prev = pv[0] >= D["dmin"]
    prev = base[(base["date"] >= pv[0]) & (base["date"] <= pv[1])] if has_prev else None

    def sums(df):
        if df is None:
            return None, None, None
        i = df.loc[df["transaction_type"] == "Income", "amount"].sum()
        x = df.loc[df["transaction_type"] == "Expense", "amount"].sum()
        return i, x, i - x

    inc, exp, net = sums(cur)
    inc_p, exp_p, net_p = sums(prev)
    saldo = cash_at(fin, e)
    saldo_0 = cash_at(fin, s - timedelta(days=1)) if s > D["dmin"] else None
    ratio = f"{pct(exp / inc * 100)}" if inc else "-"
    kpi_cards([
        {"label": "Total pemasukan", "value": rp(inc), "foot": delta_html(inc, inc_p)},
        {"label": "Total pengeluaran", "value": rp(exp), "foot": delta_html(exp, exp_p, up_good=False)},
        {"label": "Arus kas bersih", "value": rp(net), "tone": "pos" if net >= 0 else "neg", "foot": delta_html(net, net_p)},
        {"label": "Saldo akhir periode", "value": rp(saldo),
         "foot": (delta_html(saldo, saldo_0).replace("vs periode sebelumnya", "vs awal periode") if saldo_0 else "Dari seluruh transaksi")},
        {"label": "Rasio pengeluaran", "value": ratio, "foot": "Pengeluaran ÷ pemasukan"},
        {"label": "Jumlah transaksi", "value": num(len(cur)), "foot": delta_html(len(cur), len(prev) if has_prev else None)},
    ])

    with st.container(border=True):
        h1, h2 = st.columns([3, 1])
        with h1:
            card_title("Pemasukan vs pengeluaran", "Per periode (juta rupiah) dengan arus kas bersih")
        with h2:
            level = st.selectbox("Agregasi", LEVELS, key="fn_level", **({} if "fn_level" in st.session_state else {"index": 2}), label_visibility="collapsed")
        b = cur[cur["transaction_type"].isin(["Income", "Expense"])].assign(bucket=lambda d: bucket(d["date"], level))
        idx = bucket_range(s, e, level)
        piv = b.pivot_table(index="bucket", columns="transaction_type", values="amount", aggfunc="sum", fill_value=0).reindex(idx, fill_value=0)
        for col in ("Income", "Expense"):
            if col not in piv:
                piv[col] = 0
        piv["Net"] = piv["Income"] - piv["Expense"]
        labels = [bucket_label(d, level) for d in idx]
        fig = go.Figure()
        fig.add_bar(x=labels, y=piv["Income"] / 1e6, name="Pemasukan", marker_color=PINK, customdata=piv["Income"],
                    hovertemplate="Rp%{customdata:,.0f}<extra></extra>")
        fig.add_bar(x=labels, y=piv["Expense"] / 1e6, name="Pengeluaran", marker_color=MAROON, customdata=piv["Expense"],
                    hovertemplate="Rp%{customdata:,.0f}<extra></extra>")
        fig.add_scatter(x=labels, y=piv["Net"] / 1e6, name="Arus kas bersih", mode="lines+markers" if len(labels) <= 40 else "lines",
                        line=dict(color=SAGE, width=2.5), customdata=piv["Net"], hovertemplate="Rp%{customdata:,.0f}<extra></extra>")
        style_fig(fig, 340)
        fig.update_layout(barmode="group", hovermode="x unified", bargap=0.25)
        jt_axis(fig)
        time_axis(fig, idx, level)
        show(fig, "fn_trend")

    with st.container(border=True):
        card_title("Saldo kas", "Saldo berjalan (cash_balance) dari seluruh transaksi pada rentang tanggal")
        full = fin[(fin["date"] >= s) & (fin["date"] <= e)]
        daily = full.sort_values(["date", "transaction_id"]).groupby("date")["cash_balance"].last()
        fig = go.Figure(go.Scatter(
            x=[fmt_date(d) for d in daily.index], y=daily.values / 1e6, mode="lines", line=dict(color=MAROON, width=2.5),
            fill="tozeroy", fillcolor="rgba(212,135,156,.25)", customdata=daily.values,
            hovertemplate="Rp%{customdata:,.0f}<extra></extra>", name="Saldo kas"))
        style_fig(fig, 270, legend=False)
        fig.update_layout(hovermode="x unified")
        jt_axis(fig)
        time_axis(fig, daily.index, "Harian", max_ticks=7)
        fig.update_xaxes(tickangle=0)
        show(fig, "fn_saldo")

    left, right = st.columns(2)
    with left, st.container(border=True):
        card_title("Pemasukan per kategori")
        ic = cur[cur["transaction_type"] == "Income"].groupby("category")["amount"].sum().sort_values(ascending=False)
        if ic.empty:
            st.markdown('<div class="empty">Tidak ada pemasukan pada filter ini.</div>', unsafe_allow_html=True)
        else:
            horizontal_bar(ic.index, ic.values, "fn_inc_cat", color=PINK)
    with right, st.container(border=True):
        card_title("Pengeluaran per kategori")
        ec = cur[cur["transaction_type"] == "Expense"].groupby("category")["amount"].sum().sort_values(ascending=False)
        if ec.empty:
            st.markdown('<div class="empty">Tidak ada pengeluaran pada filter ini.</div>', unsafe_allow_html=True)
        else:
            horizontal_bar(ec.index, ec.values, "fn_exp_cat", color=MAROON)

    left, right = st.columns([1, 1.2])
    with left, st.container(border=True):
        card_title("Metode pembayaran", "Pemasukan dan pengeluaran per metode (juta rupiah)")
        pm_ = cur[cur["transaction_type"].isin(["Income", "Expense"])].pivot_table(
            index="payment_method", columns="transaction_type", values="amount", aggfunc="sum", fill_value=0)
        fig = go.Figure()
        for col, nm, colr in (("Income", "Pemasukan", PINK), ("Expense", "Pengeluaran", MAROON)):
            if col in pm_:
                fig.add_bar(x=pm_.index, y=pm_[col] / 1e6, name=nm, marker_color=colr, customdata=pm_[col],
                            hovertemplate="Rp%{customdata:,.0f}<extra></extra>")
        style_fig(fig, 300)
        fig.update_layout(barmode="group", hovermode="x unified", bargap=0.3)
        jt_axis(fig)
        show(fig, "fn_pay")
    with right, st.container(border=True):
        card_title("Dari pemasukan ke arus kas bersih", "Pengeluaran terbesar per kategori")
        if inc == 0 and exp == 0:
            st.markdown('<div class="empty">Pilih jenis Pemasukan/Pengeluaran untuk melihat grafik ini.</div>', unsafe_allow_html=True)
        else:
            ec_top = ec.head(6)
            rest = ec.iloc[6:].sum()
            names = ["Pemasukan"] + list(ec_top.index) + (["Lainnya"] if rest > 0 else []) + ["Arus kas bersih"]
            vals = [inc] + [-v for v in ec_top.values] + ([-rest] if rest > 0 else []) + [0]
            meas = ["relative"] * (len(names) - 1) + ["total"]
            fig = go.Figure(go.Waterfall(
                x=names, y=[v / 1e6 for v in vals[:-1]] + [net / 1e6], measure=meas, customdata=vals[:-1] + [net],
                increasing=dict(marker=dict(color=PINK)), decreasing=dict(marker=dict(color=MAROON)),
                totals=dict(marker=dict(color=SAGE)), connector=dict(line=dict(color=LINE)),
                hovertemplate="%{x}<br>Rp%{customdata:,.0f}<extra></extra>"))
            style_fig(fig, 300, legend=False)
            fig.update_xaxes(tickangle=-30)
            jt_axis(fig)
            show(fig, "fn_waterfall")

    with st.container(border=True):
        card_title("Detail transaksi keuangan", "Sesuai filter")
        det = cur.sort_values(["date", "transaction_id"], ascending=False)[
            ["transaction_id", "date", "transaction_type", "category", "amount", "description", "payment_method",
             "reference_id", "cash_balance"]]
        view = det.assign(date=det["date"].dt.strftime("%Y-%m-%d"), amount=det["amount"].map(rp), cash_balance=det["cash_balance"].map(rp))
        show_df(view, "fn_detail", height=320)
        st.download_button("Unduh CSV", det.to_csv(index=False).encode("utf-8"), "transaksi_keuangan.csv", "text/csv", key="fn_dl")


# ─────────────────────────────────────────────────────────────────────────────
# Main — satu halaman, navigasi lewat tombol di atas
# ─────────────────────────────────────────────────────────────────────────────
st.markdown(CSS, unsafe_allow_html=True)

SECTIONS = [
    ("overview", "Ringkasan Bisnis", page_overview, "ov_"),
    ("inventory", "Stok", page_inventory, "iv_"),
    ("sales", "Penjualan", page_sales, "sl_"),
    ("finance", "Keuangan", page_finance, "fn_"),
]
if st.session_state.get("section") not in {k for k, *_ in SECTIONS}:
    st.session_state["section"] = "overview"


def _on_nav_change() -> None:
    """Simpan bagian aktif; klik ulang pada tab yang sama tidak mengosongkan pilihan."""
    chosen = st.session_state.get("nav_choice")
    if chosen is None:
        st.session_state["nav_choice"] = st.session_state["section"]
    else:
        st.session_state["section"] = chosen


def run_section(prefix: str, fn) -> None:
    """Jalankan satu bagian dan ingat filternya, supaya tidak reset saat pindah bagian."""
    keep = st.session_state.setdefault("_keep", {})
    for k, v in keep.items():
        if k.startswith(prefix) and k not in st.session_state:
            st.session_state[k] = v
    fn()
    for k in list(st.session_state.keys()):
        if k.startswith(prefix) and not k.endswith("_dl"):
            keep[k] = st.session_state[k]


raw, fname = find_data_bytes()
with st.expander("Ganti dataset Excel untuk sesi ini", expanded=raw is None):
    up = st.file_uploader("File Excel dataset", type=["xlsx"], key="uploaded_dataset")
    if st.button("Pakai dataset ini", disabled=up is None):
        candidate = up.getvalue()
        try:
            load_data(candidate)
        except (OSError, ValueError, KeyError, TypeError, BadZipFile) as exc:
            st.error(f"Dataset tidak bisa dibaca: {exc}")
        else:
            st.session_state["_upload"] = (candidate, up.name)
            for key in st.session_state.pop("_keep", {}):
                st.session_state.pop(key, None)
            st.rerun()
D, load_err = None, None
if raw is not None:
    try:
        D = load_data(raw)
    except Exception as exc:  # noqa: BLE001
        load_err = exc

if raw is None:
    st.warning(f"File **{DATA_FILENAME}** belum tersedia. Unggah dataset Excel untuk membuka dasbor.")
    st.stop()
if load_err is not None:
    st.error(f"Dataset tidak bisa dibaca: {load_err}")
    st.stop()

# Navigasi: segmented control selebar halaman (tab aktif = pill putih bertulisan maroon)
_labels = {k: label for k, label, _fn, _pre in SECTIONS}
with st.container(key="topnav"):
    try:
        st.segmented_control("Navigasi", list(_labels), format_func=_labels.get, key="nav_choice",
                             default=st.session_state["section"], on_change=_on_nav_change,
                             label_visibility="collapsed", width="stretch")
    except TypeError:  # Streamlit lama tanpa parameter width
        st.segmented_control("Navigasi", list(_labels), format_func=_labels.get, key="nav_choice",
                             default=st.session_state["section"], on_change=_on_nav_change,
                             label_visibility="collapsed")
st.markdown('<div class="nav-line"></div>', unsafe_allow_html=True)

for key, _label, fn, prefix in SECTIONS:
    if st.session_state["section"] == key:
        run_section(prefix, fn)
