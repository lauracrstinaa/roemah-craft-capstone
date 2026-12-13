# Audit rilis Roemah Craft ASAH A26-CS157

14 Desember 2026. Audit ulang branch `bimo/asah-integrasi-ai-ds` dari commit `29d6b2b`. Status worksheet dibaca dari tab Tech Stack. Pengujian tulis dijalankan pada database lokal uji.

| Checklist wajib | Hasil audit | Bukti yang masih diperlukan |
| --- | --- | --- |
| Full Stack A3–A7 | Lulus lokal. Build React, unit Express, serta uji stok, transaksi, akses peran, dan penanganan kesalahan berjalan. Login owner dan halaman utama juga terbuka pada produksi. | Uji ulang alur tulis pada database uji Preview sebelum merge. |
| Full Stack A8 | Situs produksi terbuka dan login owner berhasil di Chrome desktop. GitHub mencatat status Vercel sukses untuk `29d6b2b`. Akun audit mendapat 404 di halaman detail deployment. | URL Preview yang dapat diakses dan hasil uji tampilan ponsel untuk versi branch ini. |
| Gen AI C3, C5, C6, C8 | Lulus audit kode dan lokal. Dokumentasi masalah, preprocessing, sumber data, dan perbandingan model tersedia. | — |
| Gen AI C4 | Bukti tersedia dengan simulasi berlabel yang diadaptasi dari nama produk, varian, SKU, dan kanal workbook DS. Lima keluarga produk disisihkan dari pelatihan. Evaluasi pada holdout simulasi mencapai macro-F1 1,000. | Data pesan pelanggan yang berizin diperlukan untuk mengukur performa dunia nyata. |
| Gen AI C7 | Bukti lokal sebelumnya menunjukkan Gemini HTTP 200 dan FastAPI `generated` dengan harga dari katalog. Pada audit ulang, resolusi DNS Gemini dari terminal gagal sebelum permintaan dikirim. Integrasi OpenAI spesifik belum diuji dengan kunci proyek OpenAI. | Ulangi panggilan provider asli dari lingkungan deployment dan cocokkan mode, fakta katalog, dan log provider. |
| Gen AI C9 | Kontrak FastAPI dan Express teruji lokal. Produksi mengembalikan `ai_service: not_configured`. | FastAPI AI melalui HTTPS dan uji Playground di Vercel Preview. |
| Data Science E3–E9 | Bukti tersedia pada workbook demo. Tujuh tes DS lulus, termasuk KPI, forecast, dan kontrak API. Produksi menampilkan bahwa dashboard DS belum dikonfigurasi. | Konfirmasi workbook operasional UMKM dan uji DS melalui Express Preview. |

## Hasil uji ulang

| Uji | Hasil |
| --- | --- |
| Frontend Vite | Build produksi berhasil. |
| Express dan MySQL | 8/8 unit, 26/26 E2E, dan 13/13 integrasi dengan mock layanan. |
| Gen AI | 108/108 regresi, 3/3 pemeriksaan sumber, dan 11/11 tes integrasi FastAPI. |
| Data Science | 7/7 tes dari workbook demo. |
| Verifier Preview | Empat skenario fixture HTTP lulus, termasuk penolakan jawaban `reference`, origin yang tidak sesuai, dan kredensial yang belum tersedia. |
| Browser produksi | Dashboard, Cek Stok, Kelola Item, Transaksi, Ringkasan, Modal & Kategori, Analitik, dan Asisten AI terbuka sebagai owner. Status AI dan DS di atas teramati pada aplikasi. |

Telegram diuji dengan webhook simulasi hingga pencatatan keluhan di database. Bot dan pengiriman balasan live masih memerlukan kredensial dan lingkungan uji tim. Butir opsional dashboard dan prediksi memiliki bukti kode atau uji lokal. Bukti kesepakatan awal tim dan pengujian layanan live perlu dipadankan dengan catatan tim sebelum checkbox terkait diperbarui.

## Pembagian verifikasi terakhir

- **Full Stack/Vercel** memasang `AI_SERVICE_URL`, `AI_SERVICE_KEY`, `DS_SERVICE_URL`, dan `DS_SERVICE_KEY` untuk branch Preview. Gunakan database dan dua akun uji, lalu jalankan `node scripts/cek-preview.js <origin-preview>` dari `backend`. Buka Preview melalui desktop dan ponsel.
- **Gen AI** menjalankan FastAPI dengan E5/FAISS, katalog demo, dan kunci provider di server. Ulangi `ai/verifikasi_rilis.py` untuk memeriksa `generated`. Jika OpenAI merupakan target khusus, gunakan kunci proyek OpenAI pada layanan dan periksa log provider tersebut.
- **Data Science** menyediakan HTTPS untuk `/overview` dan `/predictions` dengan kunci layanan. Konfirmasi label demo atau workbook operasional dan cocokkan KPI serta tanggal prediksi dengan sumber yang disetujui.

[Worksheet Tech Stack](https://docs.google.com/spreadsheets/d/1DcT5JBCfllgeN3DnJCHfyqqd5NZcjfJ_VvrN-4z4YRE/edit?gid=1834316795) · [Panduan integrasi](INTEGRASI-AI-DS.md) · [Evaluasi Gen AI](ai/Evaluasi_Bimo.md)
