# Integrasi Layanan AI & DS — Panduan untuk Tim AI dan Tim DS

Dokumen ini menjelaskan bagaimana layanan kalian (FastAPI dari tim AI, model/dashboard dari tim DS) tersambung ke aplikasi Roemah Craft: alurnya, format data yang harus dipenuhi, cara melihat hasilnya di aplikasi, dan cara mengecek layanan kalian sebelum diserahkan.

Cara menjalankan aplikasinya ada di [README.md](README.md).

---

## 1. Gambaran alur

```
                    ┌──────────────── Website Roemah Craft (tim FS) ────────────────┐
 Pelanggan          │                                                                │
 (Telegram) ──────▶ │  Backend Express ──POST /chat──▶  Layanan AI (FastAPI, tim AI) │
                    │       │          ◀─intent, sentimen, jawaban──                 │
 Balasan bot ◀───── │       │                                                        │
                    │       ▼                                                        │
                    │   Database MySQL (ai_conversations, complaints)                │
                    │       │                                                        │
                    │       ▼                                                        │
 Pemilik toko ◀──── │  Halaman "Asisten AI": Keluhan · Riwayat Chat · Sentimen ·     │
 (Ibu Herta)        │                        Uji Asisten                             │
                    │                                                                │
                    │  Halaman "Analitik" ──GET /predictions──▶ Layanan DS (tim DS)  │
                    │        └── iframe ──────────────────────▶ Dashboard Streamlit  │
                    └────────────────────────────────────────────────────────────────┘
```

Poin penting:

- **Layanan AI tidak berhubungan langsung dengan Telegram.** Telegram mengirim pesan ke backend kita (`/webhooks/telegram`). Backend meneruskan **teks pesannya saja** ke `POST /chat` milik tim AI, lalu mengirim balasan ke pelanggan. Token bot Telegram disimpan di backend FS.
- **Layanan AI hanya menerima `{ "message": "..." }`.** Tidak ada ID pelanggan atau riwayat percakapan yang dikirim. ID pelanggan di-hash SHA-256 dan hanya disimpan di database kita. Kalau model kalian butuh konteks percakapan sebelumnya, bicarakan dengan tim FS supaya kontraknya diubah.
- **Kalau layanan AI lambat (lebih dari 10 detik), error, atau kuota habis**, backend tetap membalas pelanggan dengan pesan cadangan ("Maaf, asisten sedang bermasalah…") dan mencatat status `fallback` atau `error`. Aplikasi tidak ikut mati.
- **Pesan bertipe `keluhan` otomatis masuk inbox Keluhan** di dashboard pemilik, berstatus "Baru". Pemilik lalu menindaklanjutinya (Diproses → Selesai) dan menulis catatan.
- **Hasil layanan DS hanya bisa dilihat pemilik** (role `owner`). Admin/kasir tidak bisa membuka halaman Analitik.

---

## 2. Kontrak layanan AI (tim AI)

Backend memanggil layanan kalian dengan:

| | |
|---|---|
| Endpoint | `POST {AI_SERVICE_URL}/chat` |
| Header | `Content-Type: application/json` dan `X-API-Key: {AI_SERVICE_KEY}` |
| Batas waktu | 10 detik (`AI_TIMEOUT_MS`). Lewat dari itu, backend memakai pesan cadangan |
| Health check | `GET {AI_SERVICE_URL}/health` → `200`. Dipakai untuk status "Layanan AI sedang bermasalah" di dashboard |

**Request**
```json
{ "message": "Berapa harga buket mawar merah?" }
```

**Response 200**
```json
{
  "intent": "informasi_produk",
  "intent_confidence": 0.9234,
  "sentiment": "positif",
  "response": "Buket mawar merah mulai Rp75.000..."
}
```

| Field | Tipe | Nilai yang valid |
|---|---|---|
| `intent` | teks | `informasi_produk`, `cara_pemesanan`, `keluhan`, `informasi_usaha` |
| `intent_confidence` | angka | `0` sampai `1` |
| `sentiment` | teks | `positif` atau `negatif` |
| `response` | teks | Jawaban untuk pelanggan, tidak boleh kosong |

Nama field dan nilainya harus **persis sama**, termasuk huruf kecil dan garis bawah. Contoh: `intent_confidence`, bukan `confidence`. `keluhan` adalah satu-satunya intent yang membuat entri di inbox Keluhan.

**Kode status lain**

| Status | Kapan | Yang dilakukan backend |
|---|---|---|
| `401` / `403` | `X-API-Key` tidak ada atau salah | Status `error`, pesan cadangan |
| `429` | Kuota habis (misalnya kuota LLM gratis) | Status `fallback`, pesan cadangan |
| `4xx` lain, `5xx` | Error lain | Status `error`, pesan cadangan |

Kalau kalian memakai LLM (Gemini/GPT/dll.) untuk RAG, API key LLM itu **disimpan di server FastAPI kalian**, tidak dikirim ke tim FS. Yang tim FS butuhkan hanya URL FastAPI dan `AI_SERVICE_KEY` (kunci antara backend kita dan FastAPI kalian).

---

## 3. Kontrak layanan DS (tim DS)

**Prediksi** — `GET {DS_SERVICE_URL}/predictions` → `200` JSON. Batas waktu 10 detik.

Usulan bentuk (array objek):
```json
[
  { "sku": "MAT-PLS", "product": "Plastik Cellophane", "prediksi_pakai_minggu_depan": 48, "saran_restock": 53 }
]
```
- Array objek ditampilkan sebagai **tabel** di halaman Analitik. Kolom tabel diambil dari nama field objek pertama, dan garis bawah ditampilkan sebagai spasi.
- Kolom `saran_restock` yang bernilai lebih dari 0 ditandai merah tebal.
- Bentuk lain (objek, teks) tetap diterima tapi ditampilkan sebagai JSON mentah.
- SKU mengikuti data aplikasi, misalnya `BST-MWR` (bunga) dan `MAT-KRT` (material).

**Dashboard** — URL Streamlit ditampilkan di halaman Analitik dalam iframe (`VITE_DS_DASHBOARD_URL`).
- Dashboard tidak boleh memblokir iframe (`X-Frame-Options: DENY/SAMEORIGIN` atau CSP `frame-ancestors`).
- Untuk Streamlit Community Cloud, tambahkan `?embed=true` di akhir URL supaya tampil tanpa menu Streamlit.

---

## 4. Melihat alurnya berjalan (tanpa menunggu layanan asli)

Aplikasi menyertakan **mock server** yang meniru layanan AI dan DS: `backend/scripts/mock-services.js`. Mock ini juga bisa dipakai sebagai **contoh jawaban yang sesuai kontrak**.

1. Jalankan aplikasi sesuai [README.md](README.md) bagian 1 sampai 3, termasuk `npm run seed:sim` supaya ada data.
2. Di terminal baru: `cd backend` lalu `npm run mock`. AI berjalan di `:8001`, DS di `:8002`.
3. Isi `backend/.env`:
   ```env
   AI_SERVICE_URL=http://localhost:8001
   AI_SERVICE_KEY=mock-key
   DS_SERVICE_URL=http://localhost:8002
   TELEGRAM_WEBHOOK_SECRET=rahasia-lokal
   ```
   dan `frontend/.env`: `VITE_DS_DASHBOARD_URL=http://localhost:8002`. Restart backend dan frontend.
4. Login sebagai `owner` / `owner12345`, lalu coba:
   - **Asisten AI → Uji Asisten**: ketik pertanyaan seperti pelanggan. Terlihat jawaban, intent beserta tingkat keyakinan, sentimen, status, dan waktu respons. Ketik `#timeout`, `#kuota`, atau `#error` untuk melihat jalur gagal.
   - **Simulasikan pesan dari Telegram** (ini yang masuk ke Keluhan):
     ```bash
     curl -X POST http://localhost:4000/api/v1/webhooks/telegram -H "Content-Type: application/json" -H "X-Telegram-Bot-Api-Secret-Token: rahasia-lokal" -d "{\"message\":{\"chat\":{\"id\":123},\"text\":\"bunganya layu, saya kecewa\"}}"
     ```
     Lalu lihat tab **Keluhan**, **Riwayat Chat**, dan **Sentimen**.
   - **Analitik**: dashboard dan tabel prediksi dari mock DS.

Pesan dari tab Uji Asisten tersimpan di Riwayat Chat dengan label "Uji (web)", tapi **tidak** masuk Keluhan dan tidak dihitung di Sentimen.

---

## 5. Menyambungkan layanan kalian sendiri

**Langkah 1 — cek dulu layanan kalian terhadap kontrak.** Langkah ini cukup butuh Node 20+, tanpa database:

```bash
cd backend
node scripts/cek-layanan.js ai https://url-fastapi-kalian KEY-KALIAN
node scripts/cek-layanan.js ds https://url-layanan-ds-kalian https://url-streamlit-kalian
```

Skrip ini menguji:
- **AI:** `/health`, penolakan request tanpa key atau dengan key salah, empat contoh pertanyaan (field, nilai, dan waktu respons di bawah 10 detik), dan penolakan pesan kosong.
- **DS:** `/predictions` (status, JSON, bentuk tabel, kolom usulan) dan apakah dashboard boleh di-embed di iframe.

Poin bertanda `✖` wajib diperbaiki. Poin bertanda `!` adalah catatan, misalnya intent berbeda dari yang diharapkan. Itu soal akurasi model, bukan pelanggaran kontrak.

**Langkah 2 — coba di aplikasi.** Ganti nilai di `backend/.env` (dan `frontend/.env` untuk dashboard) dengan URL dan key kalian, restart, lalu ulangi langkah di bagian 4.

**Langkah 3 — serahkan ke tim FS:**
- [ ] `AI_SERVICE_URL` (URL publik HTTPS, misalnya Render atau Hugging Face Spaces) dan `AI_SERVICE_KEY`
- [ ] `DS_SERVICE_URL` dan URL dashboard Streamlit (dengan `?embed=true`)
- [ ] Hasil `cek-layanan.js` yang lulus semua
- [ ] Info kuota atau batasan (misalnya batas request per menit LLM gratis, atau server yang "tidur" saat tidak dipakai, sehingga request pertama bisa lebih dari 10 detik)
