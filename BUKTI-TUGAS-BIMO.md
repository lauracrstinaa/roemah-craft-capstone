# Hasil tugas Bimo Rahman Fauzan

| Bagian Project Plan | Hasil |
| --- | --- |
| Intent mandiri | Naive Bayes dengan normalisasi, tokenisasi, empat kelas seimbang dan aturan perutean. 136 contoh latih, 28 contoh uji simulasi. |
| Adaptasi workbook DS | Nama produk, varian, SKU, dan kanal dari workbook diubah menjadi konteks untuk pesan simulasi berlabel. Lima keluarga produk ditahan untuk evaluasi. |
| Pembanding | Validasi silang model adaptasi memilih unigram + bigram dengan alpha 0,5 untuk intent. Model lama dan adaptasi mencapai macro-F1 1,000 pada holdout DS. Hasil tiap konfigurasi tercatat di ai/Evaluasi_Bimo.md. |
| Sentimen | Model dilatih dengan 60 contoh dan dievaluasi dengan 14 contoh simulasi. Sentimen pada alur chat dihitung bila pesan masuk jalur keluhan. |
| Serving | FastAPI, OpenAPI, autentikasi /chat, Express, Uji Asisten dan riwayat MySQL. Delapan cek kontrak lulus. |
| Katalog dan FAQ | Embedding multilingual-e5-small dan FAISS IndexFlatIP tersedia untuk pencarian semantik. Pencarian kata berjalan saat direktori model belum dikonfigurasi. Katalog berisi harga simulasi. Informasi yang belum ditemukan diarahkan ke admin. |
| Generasi | Uji dari laptop berhasil mendapatkan mode `generated` melalui Gemini asli. Saat provider gagal, asisten menampilkan teks rujukan. Uji Vercel Preview masih terbuka. |
| Uji | 108/108 regresi dan 12/12 pertanyaan luar konteks melalui /chat. Skenario regresi dipakai dalam iterasi pengembangan. |
| Kanal | Payload simulasi Telegram berhasil membuat entri keluhan dengan sentimen negatif di MySQL. Bot live belum diuji. |
| Masih diperlukan | Katalog dan FAQ resmi, data pelanggan berizin, hosting HTTPS, akses bot, serta demo dan feedback Ibu Herta. |

Data latih dan uji mencakup simulasi awal Bimo dan simulasi yang diadaptasi dari workbook DS. Katalog contoh standar berasal dari backend/data/sim/items.json milik tim. Fakta Bekasi berasal dari Project Plan. Sampel simulasi kecil belum mengukur performa pada pelanggan nyata.

Jalankan web dan API sesuai README.md dan AI-LOKAL.md. Reproduksi adaptasi sesuai panduan AI-LOKAL.md, lalu jalankan `python ai/uji_ai.py` dari root repositori. Rincian model adaptasi ada di ai/Evaluasi_Bimo.md.

E5 dan FAISS diaktifkan di laptop dan diuji dengan 108 skenario regresi, 3 pemeriksaan sumber pengetahuan, 8 cek kontrak, serta alur Express hingga penyimpanan MySQL. Uji harga Buket Snack Varian 2 mengembalikan Rp120.000 dari katalog simulasi.
