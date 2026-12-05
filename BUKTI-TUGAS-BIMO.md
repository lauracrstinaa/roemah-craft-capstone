# Hasil tugas Bimo Rahman Fauzan

| Bagian Project Plan | Hasil |
| --- | --- |
| Intent mandiri | Naive Bayes dengan normalisasi huruf, tokenisasi, empat kelas seimbang dan aturan perutean. 56 contoh latih, 8 contoh uji. |
| Pembanding | Seleksi melalui validasi silang memilih unigram alpha 2. Delapan contoh uji lama kini diprediksi benar setelah penambahan contoh latih simulasi. Kesalahan uji lama telah diperiksa saat pengembangan. Hasil tiap konfigurasi tercatat di ai/Evaluasi_Bimo.md. |
| Sentimen | Dua konfigurasi memprediksi 4/4 contoh sentimen dengan benar dari 20 contoh latih. Pesan netral pada chat tidak diberi sentimen. |
| Serving | FastAPI, OpenAPI, autentikasi /chat, Express, Uji Asisten dan riwayat MySQL. Delapan cek kontrak lulus. |
| Katalog dan FAQ | Embedding multilingual-e5-small dan FAISS IndexFlatIP tersedia untuk pencarian semantik. Pencarian kata berjalan saat direktori model belum dikonfigurasi. Katalog berisi harga simulasi. Informasi yang belum ditemukan diarahkan ke admin. |
| Generasi opsional | Konfigurasi API kompatibel Chat Completions melalui AI_GENERATION_URL, AI_GENERATION_KEY, dan AI_GENERATION_MODEL. Tanpa konfigurasi, bot menampilkan teks rujukan. Penyedia eksternal belum diuji. |
| Uji | 108/108 regresi dan 12/12 pertanyaan luar konteks melalui /chat. Skenario regresi dipakai dalam iterasi pengembangan. |
| Kanal | Payload simulasi Telegram berhasil membuat entri keluhan dengan sentimen negatif di MySQL. Bot live belum diuji. |
| Masih diperlukan | Katalog dan FAQ resmi, data pelanggan berizin, hosting HTTPS, akses bot, serta demo dan feedback Ibu Herta. |

Data latih dan uji adalah contoh simulasi dari eksperimen Bimo. Katalog contoh berasal dari backend/data/sim/items.json milik tim. Fakta Bekasi berasal dari Project Plan. Hasil pada sampel simulasi kecil tidak mengukur performa pada pelanggan nyata.

Jalankan web dan API sesuai README.md dan AI-LOKAL.md. Untuk mengulang uji dari folder ai, pasang requirements.txt dan httpx, lalu jalankan python model_offline.py dan python uji_ai.py. Rincian percobaan model ada di ai/Hasil_Model.txt.

E5 dan FAISS diaktifkan di laptop dan diuji dengan 108 skenario regresi, 3 pemeriksaan sumber pengetahuan, 8 cek kontrak, serta alur Express hingga penyimpanan MySQL. Uji harga Buket Snack Varian 2 mengembalikan Rp120.000 dari katalog simulasi.
