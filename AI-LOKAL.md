# Menjalankan AI Roemah Craft

Layanan FastAPI mengikuti kontrak POST /chat di INTEGRASI-AI-DS.md. Endpoint menerima `{"message":"..."}` dan header X-API-Key. Sapaan dan pertanyaan di luar topik dapat mengembalikan label null dengan balasan yang dapat ditampilkan oleh aplikasi.

## Windows PowerShell

Dari direktori proyek, buka terminal untuk layanan AI.

    cd ai
    python -m pip install -r requirements.txt
    $env:AI_SERVICE_KEY = '<buat kunci acak dan samakan dengan backend>'
    python -m uvicorn api:app --host 127.0.0.1 --port 8011

Tambahkan kedua pengaturan berikut pada backend/.env, dengan kunci yang sama. Jangan sertakan kunci asli di ZIP atau commit.

    AI_SERVICE_URL=http://127.0.0.1:8011
    AI_SERVICE_KEY=<kunci yang sama>

Jalankan backend, MySQL/TiDB, dan frontend sesuai README utama. Di akun owner, buka Asisten AI, lalu Uji Asisten. Untuk mengecek kontrak tanpa database, jalankan dari folder backend:

    node scripts/cek-layanan.js ai http://127.0.0.1:8011 <kunci yang sama>

Model intent dan sentimen memakai data simulasi. Nilai intent_confidence adalah skor relatif Naive Bayes untuk label akhir, termasuk saat aturan memilih label, sehingga belum terkalibrasi. Model sentimen biner pada pesan umum dapat memberi label meski nada pesan netral. Balasan memakai template berbahasa Indonesia. Jawaban katalog, RAG dan publikasi layanan masih memerlukan pengerjaan.

Chat produk, pemesanan, dan informasi usaha tidak diberi label sentimen. Layanan demo belum memiliki harga katalog terverifikasi.

## Menyalakan pencarian semantik

Eksekusi dari direktori proyek. Model memakai CPU dan diunduh sekali ke .local/e5.

    python -m pip install -r ai/requirements.txt -r ai/requirements-rag.txt
    python ai/unduh_embedding.py
    $env:AI_E5_DIRECTORY = (Resolve-Path .local/e5).Path
    cd ai
    python -m uvicorn api:app --host 127.0.0.1 --port 8011

Gunakan juga AI_SERVICE_KEY yang sama dengan backend. Model embedding intfloat/multilingual-e5-small menggunakan prefiks query dan passage, mean pooling dan normalisasi L2. FAISS IndexFlatIP mengurutkan kandidat yang lolos pemeriksaan nama produk dan varian. Katalog simulasi tetap ditandai pada balasan. Jika AI_E5_DIRECTORY belum disetel, sistem memakai pencarian kata lokal.

AI klasifikasi menggunakan Naive Bayes untuk intent dan sentimen. Jika AI_GENERATION_URL, AI_GENERATION_KEY, dan AI_GENERATION_MODEL telah dikonfigurasi, API generatif dapat merangkai jawaban dari konteks hasil pencarian. Tanpa konfigurasi tersebut, asisten menampilkan jawaban dari sumber lokal.

Model https://huggingface.co/intfloat/multilingual-e5-small
Indeks https://github.com/facebookresearch/faiss/wiki/Faiss-indexes
