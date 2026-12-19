# Roemah Craft — Sistem Internal

Aplikasi web untuk mengelola **persediaan (stok)** dan **keuangan sederhana** toko bunga Roemah Craft (Capstone A26-CS157).

- **backend/**: REST API (Node.js + Express + MySQL), berjalan di `http://localhost:4000/api/v1`
- **frontend/**: tampilan web (React + Vite + Tailwind), berjalan di `http://localhost:5173`
- **[INTEGRASI-AI-DS.md](INTEGRASI-AI-DS.md)**: untuk **tim AI dan DS**, berisi alur aplikasi, kontrak API, cara melihat hasil layanan kalian di aplikasi, dan cara mengecek layanan sebelum diserahkan

---

## 1. Yang perlu di-install dulu

| Software | Versi | Catatan |
|---|---|---|
| [Node.js](https://nodejs.org/) | **20 atau lebih baru** | Cek dengan `node -v` |
| MySQL | **8.x** | Pilih salah satu: [XAMPP](https://www.apachefriends.org/) / MySQL Installer / Docker / TiDB Cloud |

> **Pakai XAMPP?** Buka XAMPP Control Panel, lalu klik **Start** pada **MySQL**. User bawaannya `root` dengan password kosong, jadi cocok dengan pengaturan default di bawah.
>
> **Pakai Docker?** Jalankan:
> ```bash
> docker run -d --name roemah-mysql -p 3306:3306 -e MYSQL_ROOT_PASSWORD=root mysql:8
> ```
> lalu isi `DB_PASSWORD=root` di `backend/.env`.

---

## 2. Menjalankan backend

Buka terminal di folder hasil ekstrak zip:

```bash
cd backend
cp .env.example .env        # Windows (CMD): copy .env.example .env
npm install
```

Buka `backend/.env` lalu sesuaikan minimal bagian ini:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=            # isi kalau MySQL kamu pakai password
DB_NAME=roemah_craft
JWT_SECRET=isi-dengan-teks-acak-yang-panjang
```

Lalu siapkan database dan jalankan server:

```bash
npm run migrate     # membuat database roemah_craft + semua tabel
npm run seed        # membuat akun owner/admin + kategori keuangan
npm run seed:sim    # (opsional) mengisi data simulasi stok & transaksi agar dashboard tidak kosong
npm run dev         # server jalan di http://localhost:4000/api/v1
```

Biarkan terminal ini tetap terbuka.

---

## 3. Menjalankan frontend

Buka **terminal kedua**:

```bash
cd frontend
cp .env.example .env        # Windows (CMD): copy .env.example .env
npm install
npm run dev
```
## 4. Dashboard Analitik (Streamlit)

Halaman **Analitik** di aplikasi web sudah terhubung langsung ke dashboard interaktif Streamlit (`dashboard-ds`) yang di-deploy secara mandiri di Streamlit Community Cloud, sehingga tidak perlu menginstal maupun menjalankan server Streamlit secara lokal:

- **URL Dashboard (Embed):** `https://roemahcraftdashboard.streamlit.app/?embed=true`
- **URL Dashboard (Standalone):** `https://roemahcraftdashboard.streamlit.app/`
- **DS API (FastAPI):** `https://roemah-craft-ds-api.vercel.app`

---

Jika `VITE_DS_DASHBOARD_URL` di `frontend/.env` kosong, halaman **Analitik** memakai URL embed di atas. Streamlit Community Cloud versi gratis "tidur" jika lama tidak dibuka; klik **Yes, get this app back up!**, tunggu sebentar, lalu refresh halaman.

### Menjalankan layanan AI dan DS secara lokal

Ringkasan penjualan, prediksi stok (DS), dan Asisten AI membutuhkan dua layanan Python. Jalankan dari root repositori di PowerShell, masing-masing di terminal terpisah.

1. Siapkan virtualenv sekali saja (folder `.local/` sudah di-gitignore):
   ```powershell
   python -m venv .local/venv
   .local/venv/Scripts/python -m pip install -r dashboard-ds/requirements-api.txt
   ```
2. Layanan DS (port 8002):
   ```powershell
   $env:DS_SERVICE_KEY = '<kunci-acak-ds>'
   .local/venv/Scripts/python -m uvicorn ds_api:app --app-dir dashboard-ds --host 127.0.0.1 --port 8002
   ```
3. Layanan AI (port 8011). Tiga variabel `AI_GENERATION_*` bersifat opsional; tanpa itu asisten menjawab dari kutipan katalog/FAQ tanpa Gen AI:
   ```powershell
   $env:AI_SERVICE_KEY = '<kunci-acak-ai>'
   $env:AI_GENERATION_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
   $env:AI_GENERATION_KEY = '<api-key-google-ai-studio>'
   $env:AI_GENERATION_MODEL = 'gemini-3.1-flash-lite'
   .local/venv/Scripts/python -m uvicorn api:app --app-dir ai --host 127.0.0.1 --port 8011
   ```
4. Isi `backend/.env` dengan kunci yang sama, lalu restart backend:
   ```env
   AI_SERVICE_URL=http://127.0.0.1:8011
   AI_SERVICE_KEY=<kunci-acak-ai>
   DS_SERVICE_URL=http://127.0.0.1:8002
   DS_SERVICE_KEY=<kunci-acak-ds>
   ```
5. Cek dari folder `backend`: `GET http://localhost:4000/api/v1/health` harus menunjukkan `ai_service: ok`. Di **Asisten AI → Uji Asisten**, label **Gen AI dengan rujukan** berarti jawaban disusun oleh Gemini.

Jangan commit API key. Simpan hanya di environment terminal atau file `.env` yang di-gitignore.

---

## 4. Akun untuk login

| Peran | Username | Password | Akses |
|---|---|---|---|
| Pemilik | `owner` | `owner12345` | Semua menu, termasuk Modal & Kategori, Analitik, Asisten AI |
| Admin/Kasir | `admin` | `admin12345` | Stok, transaksi, ringkasan |

Password bisa diganti lewat `SEED_OWNER_PASSWORD` / `SEED_ADMIN_PASSWORD` di `backend/.env` **sebelum** menjalankan `npm run seed`.

---

## 5. Perintah lain

| Lokasi | Perintah | Fungsi |
|---|---|---|
| backend | `npm test` | Menjalankan unit test |
| backend | `npm start` | Menjalankan server tanpa auto-reload |
| backend | `npm run seed:sim -- --force` | Menghapus lalu mengimpor ulang data simulasi |
| backend | `npm run mock` | Menjalankan mock layanan AI (:8001) dan DS (:8002) |
| backend | `npm run mock:test` | Uji otomatis integrasi AI/DS memakai mock (butuh database) |
| backend | `node scripts/cek-layanan.js ai <url> <key>` | Mengecek layanan AI asli terhadap kontrak (tanpa database) |
| backend | `node scripts/cek-layanan.js ds <url> [url-dashboard]` | Mengecek layanan DS asli terhadap kontrak |
| frontend | `npm run build` | Membuat versi produksi di `frontend/dist` |

---

## 6. Mencoba fitur AI & Analitik dengan mock server

Layanan AI (FastAPI) dan DS (Streamlit) dibuat oleh tim lain. Selama belum siap, pakai **mock server** yang meniru kontraknya (`backend/scripts/mock-services.js`).

**Uji otomatis** (12 skenario: intent, keluhan masuk inbox, timeout/kuota/error → pesan cadangan, webhook Telegram + hash, prediksi DS, akses owner saja):
```bash
cd backend
npm run mock:test
```
Mock dan backend dijalankan sendiri oleh skrip ini. Data uji ikut tersimpan di tabel `ai_conversations` dan `complaints`.

**Coba manual di browser:**
1. Jalankan `npm run mock` di folder backend, di **terminal ketiga**. AI berjalan di `:8001` dan DS di `:8002`.
2. Tambahkan ke `backend/.env`:
   ```env
   AI_SERVICE_URL=http://localhost:8001
   AI_SERVICE_KEY=mock-key
   DS_SERVICE_URL=http://localhost:8002
   TELEGRAM_WEBHOOK_SECRET=rahasia-lokal
   ```
   dan ke `frontend/.env`: `VITE_DS_DASHBOARD_URL=http://localhost:8002`
3. Restart backend dan frontend, lalu login sebagai `owner`. Menu **Analitik** akan menampilkan dashboard dan prediksi mock.
   Di menu **Asisten AI → Uji Asisten**, ketik pertanyaan untuk melihat jawaban, intent, dan sentimen dari asisten. Pesan uji tidak masuk Keluhan dan tidak dihitung di Sentimen.
4. Kirim pesan pelanggan palsu ke webhook bot:
   ```bash
   curl -X POST http://localhost:4000/api/v1/webhooks/telegram -H "Content-Type: application/json" -H "X-Telegram-Bot-Api-Secret-Token: rahasia-lokal" -d "{\"message\":{\"chat\":{\"id\":123},\"text\":\"bunganya layu, saya kecewa\"}}"
   ```
   Pesan itu akan muncul di menu **Asisten AI** (tab Keluhan, Riwayat Chat, dan Sentimen).

Isi pesan dengan `#timeout`, `#kuota`, atau `#error` untuk menguji jalur gagal. Kalau layanan asli sudah siap, ganti URL dan key di `.env` dengan milik tim AI/DS. Tidak ada kode yang perlu diubah.

---

## 7. Kalau ada masalah

| Gejala | Solusi |
|---|---|
| `ECONNREFUSED 127.0.0.1:3306` | MySQL belum jalan. Start MySQL di XAMPP atau Docker. |
| `Access denied for user 'root'` | `DB_USER` / `DB_PASSWORD` di `backend/.env` belum sesuai. |
| Login gagal dengan pesan "Tidak dapat terhubung ke server" | Backend belum jalan, atau `VITE_API_URL` di `frontend/.env` tidak sama dengan alamat backend. |
| Error CORS di console browser | Pastikan `CORS_ORIGIN` di `backend/.env` = `http://localhost:5173`. |
| Port 4000 / 5173 sudah dipakai | Ganti `PORT` di `backend/.env` (dan sesuaikan `VITE_API_URL`), atau tutup aplikasi yang memakai port itu. |
| Menu Asisten AI / Analitik kosong | Normal. Fitur ini butuh layanan AI/DS terpisah (`AI_SERVICE_URL`, `DS_SERVICE_URL`) yang tidak termasuk di zip ini. Untuk mencoba, pakai mock server (bagian 6). |

---

## Catatan

- Data dari `npm run seed:sim` adalah **data simulasi**, bukan data asli toko.
- Untuk TiDB Cloud: set `DB_SSL=true` dan isi host/port/user dari dashboard TiDB.
- File `.env` dan folder `node_modules` sengaja tidak disertakan di zip. Buat ulang dengan langkah di atas.

## Gen AI Roemah Craft

Asisten Roemah Craft mengelompokkan pesan pelanggan agar admin dapat menangani pertanyaan produk, pemesanan, keluhan, dan informasi usaha. Pertanyaan produk mencari rujukan katalog dan FAQ. Keluhan dari kanal terintegrasi masuk ke inbox pemilik, dengan model sentimen positif dan negatif sebagai informasi tambahan.

### Sumber data dan model

| Sumber | Penggunaan |
|---|---|
| [Dataset intent](ai/intent_roemah_craft.csv) dan [dataset sentimen](ai/sentimen_roemah_craft.csv) | Contoh pesan simulasi yang disusun Bimo untuk pelatihan dan pengujian. |
| [Workbook DS](dashboard-ds/Roemah_Craft_Dataset.xlsx) dan [skrip adaptasi](ai/siapkan_data_ds.py) | Nama produk, varian, dan SKU dari `Product_Master` serta kanal dari `Sales_Transaction` menjadi konteks contoh tambahan berlabel. Teks, intent, dan sentimen dibuat dari pola simulasi. |
| [Katalog simulasi tim](backend/data/sim/items.json), [FAQ](ai/faq.json), dan Project Plan | Rujukan produk dan informasi usaha untuk jawaban asisten. Harga katalog adalah contoh simulasi. |
| [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small) dan [FAISS](https://github.com/facebookresearch/faiss) | Embedding dan pencarian vektor katalog/FAQ. |
| [Dependensi API](ai/requirements.txt) dan [dependensi retrieval](ai/requirements-rag.txt) | Daftar library yang digunakan untuk serving dan pencarian semantik. |

### Perbandingan dan hasil evaluasi

Konfigurasi Naive Bayes dibandingkan dengan macro-F1 validasi silang lima lipatan pada data latih simulasi. Berikut hasil model intent setelah adaptasi workbook DS.

| Fitur | Alpha | Macro-F1 validasi | Macro-F1 uji |
|---|---:|---:|---:|
| Unigram | 1 | 0.926 | 1.000 |
| Unigram + bigram | 1 | 0.926 | 1.000 |
| Unigram + bigram | 0.5 | 0.934 | 1.000 |

Unigram + bigram dengan alpha 0,5 dipilih untuk intent berdasarkan macro-F1 validasi. Untuk sentimen, unigram dengan alpha 1 memperoleh macro-F1 validasi 0,900. Data latih akhir berisi 136 contoh intent dan 60 contoh sentimen. Contoh lama berbobot 1 dan contoh DS berbobot 0,125 untuk menjaga hasil regresi aplikasi.

Workbook memuat 25 keluarga produk aktif. Lima keluarga dipisahkan untuk holdout dan diberi pola kalimat uji terpisah. Pada holdout DS, model lama dan model adaptasi sama-sama mencapai macro-F1 1,000 pada 20 contoh intent dan 10 contoh sentimen. Hasil ini mengukur pesan simulasi dan performa pada pesan pelanggan asli belum diukur.

Pengujian lokal melalui `/chat` mencatat 108/108 skenario regresi dan 12/12 pertanyaan di luar konteks yang ditolak dengan sopan. Rincian skenario dan pengujian ada di [Skenario_Uji.csv](ai/Skenario_Uji.csv) dan [uji_ai.py](ai/uji_ai.py).

Panduan menjalankan FastAPI, menghubungkan Gemini, menyiapkan katalog dari Product_Master, dan mengulang adaptasi tersedia di [AI-LOKAL.md](AI-LOKAL.md). Katalog simulasi tetap berlabel simulasi sampai tim memverifikasi katalog dan harga. Lihat [evaluasi model](ai/Evaluasi_Bimo.md), [kontrak integrasi](INTEGRASI-AI-DS.md), dan [bukti tugas Gen AI](BUKTI-TUGAS-BIMO.md).
