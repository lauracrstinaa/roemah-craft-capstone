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
## 4. Menjalankan Dashboard Analitik (Streamlit)

Halaman **Analitik** di aplikasi web menampilkan dashboard interaktif dari layanan Streamlit (`dashboard-ds`). Pastikan layanan ini berjalan bersamaan dengan backend dan frontend:

```bash
cd dashboard-ds

# Aktifkan virtual environment (Windows)
.\venv\Scripts\activate

# (Opsional) Jika menggunakan macOS / Linux, gunakan:
# source venv/bin/activate

# (Opsional) Jika folder venv belum tersedia, buat dan instal dependensi terlebih dahulu:
# python -m venv venv
# pip install -r requirements.txt

# Jalankan server dashboard di http://localhost:8501
streamlit run app.py
```

Biarkan terminal ini tetap terbuka. Pastikan variabel `VITE_DS_DASHBOARD_URL=http://localhost:8501` sudah diatur di file `frontend/.env` agar dashboard tampil di halaman **Analitik**.
Buka **http://localhost:5173** di browser.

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
| [Katalog simulasi tim](backend/data/sim/items.json), [FAQ](ai/faq.json), dan Project Plan | Rujukan produk dan informasi usaha untuk jawaban asisten. Harga katalog adalah contoh simulasi. |
| [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small) dan [FAISS](https://github.com/facebookresearch/faiss) | Embedding dan pencarian vektor katalog/FAQ. |
| [Dependensi API](ai/requirements.txt) dan [dependensi retrieval](ai/requirements-rag.txt) | Daftar library yang digunakan untuk serving dan pencarian semantik. |

### Perbandingan dan hasil evaluasi

Konfigurasi Naive Bayes dibandingkan dengan macro-F1 validasi silang lima lipatan terstratifikasi pada data latih simulasi. Berikut pengaruh perubahan fitur dan smoothing pada model intent.

| Fitur | Alpha | Macro-F1 validasi | Macro-F1 uji |
|---|---:|---:|---:|
| Unigram | 1 | 0.799 | 1.000 |
| Unigram + bigram | 1 | 0.782 | 1.000 |
| Unigram | 2 | 0.819 | 1.000 |

Unigram dengan alpha 2 dipilih karena mendapat macro-F1 validasi tertinggi. Dibandingkan unigram alpha 1, kenaikannya 0.020. Data latih intent berisi 56 contoh, masing-masing 14 per kelas. Data latih sentimen berisi 20 contoh, masing-masing 10 per kelas. Keduanya memakai prior seragam tanpa resampling.

Pada split uji simulasi, model intent mencapai macro-F1 1.000 pada 8 pesan dan model sentimen mencapai macro-F1 1.000 pada 4 pesan. Beberapa skenario uji dipakai dalam iterasi pengembangan. Angka ini menggambarkan sampel simulasi kecil dan belum mengukur performa pada pesan pelanggan Roemah Craft.

Pengujian lokal melalui `/chat` mencatat 108/108 skenario regresi dan 12/12 pertanyaan di luar konteks yang ditolak dengan sopan. Rincian skenario dan pengujian ada di [Skenario_Uji.csv](ai/Skenario_Uji.csv) dan [uji_ai.py](ai/uji_ai.py).

Panduan menjalankan layanan AI bersama website tersedia di [AI-LOKAL.md](AI-LOKAL.md). Lihat [evaluasi model](ai/Evaluasi_Bimo.md) dan [bukti tugas Gen AI](BUKTI-TUGAS-BIMO.md).
