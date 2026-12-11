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

Model intent dan sentimen memakai data simulasi. Nilai intent_confidence adalah skor relatif Naive Bayes untuk label akhir, termasuk saat aturan memilih label, sehingga belum terkalibrasi. Model sentimen biner pada pesan umum dapat memberi label meski nada pesan netral. Balasan chat menggunakan template, kutipan rujukan, atau rencana jawaban dari provider yang telah divalidasi.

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
## Integrasi Gen AI dan verifikasi

Jalankan dari root repositori agar layanan dapat menemukan katalog simulasi di `backend/data/sim/items.json`.

| Lingkungan FastAPI | Pengaturan |
| --- | --- |
| `AI_SERVICE_KEY` | Kunci server-ke-server yang sama dengan nilai di Express |
| `AI_E5_DIRECTORY` | Folder berisi `model.onnx` dan `tokenizer.json` dari `python ai/unduh_embedding.py` |
| `AI_GENERATION_URL` | OpenAI: `https://api.openai.com/v1/chat/completions`. Gemini: `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` |
| `AI_GENERATION_KEY` | Kunci proyek provider, disimpan di environment server FastAPI |
| `AI_GENERATION_MODEL` | ID model yang mendukung Chat Completions dan mode JSON serta tersedia pada proyek provider |
| `AI_CATALOG_PATH` | Lokasi JSON hasil ekspor katalog yang diambil dari `Product_Master` dan telah ditinjau oleh DS |
| `AI_CATALOG_IS_SIMULATION` | Bawaan `true`. Ubah menjadi `false` setelah owner mengonfirmasi katalog aktif dan harga |

Untuk ekspor CSV UTF-8 dari tab Product_Master, jalankan `python ai/siapkan_katalog.py Product_Master.csv .local/katalog.json`. Output memuat nama produk, varian, dan harga jual online untuk produk aktif. Simpan hasil di lokasi privat layanan sampai owner menyetujui penerbitannya.

Untuk melatih ulang intent dan sentimen, siapkan `intent_roemah_craft.csv` dan `sentimen_roemah_craft.csv` dengan skema contoh di `ai/`. Gunakan teks yang sudah dianonimkan dan minta DS memisahkan pesan dari percakapan yang sama ke satu split. Jalankan `python ai/evaluasi_model.py --dataset-dir <folder>`. Skrip menolak duplikat setelah normalisasi, memeriksa label dan split, serta melaporkan jumlah contoh tiap kelas. Hasil lintas percakapan tetap perlu diperiksa DS karena normalisasi hanya menemukan duplikat teks.

Untuk mereproduksi model yang diadaptasi dari workbook DS di repositori, jalankan dari root proyek:

```powershell
python -m pip install "openpyxl>=3.1,<4"
python ai/siapkan_data_ds.py dashboard-ds/Roemah_Craft_Dataset.xlsx .local/c4/dataset
python ai/evaluasi_model.py --dataset-dir .local/c4/dataset --ds-weight 0.125
```

Skrip menggabungkan CSV simulasi lama dengan contoh baru berdasarkan nama produk, varian, dan kanal dari workbook. Lima keluarga produk yang namanya tidak muncul dalam teks lama disimpan untuk holdout. SKU dicatat untuk pelacakan sumber dan hanya teks pesan yang masuk ke model.

### Rilis FastAPI

1. Gunakan root repositori sebagai root layanan Python. Pasang `ai/requirements.txt` dan `ai/requirements-rag.txt`, lalu siapkan E5. Contoh perintah build adalah `pip install -r ai/requirements.txt -r ai/requirements-rag.txt && python ai/unduh_embedding.py`. Perintah start Linux adalah `python -m uvicorn api:app --app-dir ai --host 0.0.0.0 --port "$PORT"`.
2. Buka Swagger di `/docs`. Pilih **Authorize**, gunakan `AI_SERVICE_KEY`, lalu cek `GET /ready`. Untuk uji RAG, hasil harus mencantumkan `e5_faiss`. Jalankan `POST /chat` dengan contoh produk yang tercantum di katalog. Periksa `response_mode: "generated"` dan bandingkan harga dengan sumber.
3. FS memasang `AI_SERVICE_URL` (URL dasar HTTPS) dan `AI_SERVICE_KEY` di backend Vercel, lalu menguji deployment preview lewat Asisten AI. Untuk Telegram, FS memakai bot uji dan kunci webhook milik tim. Cek bahwa satu keluhan masuk inbox dan Telegram mengonfirmasi penerimaan balasan.
4. DS memberikan URL prediksi dan URL Streamlit, lalu FS mengatur `DS_SERVICE_URL` pada backend dan `VITE_DS_DASHBOARD_URL` pada build frontend. Halaman Analitik menampilkan prediksi dan iframe secara terpisah. Uji keduanya pada preview sebelum rilis.

Provider menerima fakta hasil retrieval untuk memilih pembuka, urutan, dan format jawaban. FastAPI merender fakta asli secara lokal, jadi nilai harga, varian, dan label simulasi tetap utuh. Pesan asli pelanggan diproses di FastAPI. Timeout, kuota habis, atau rencana jawaban yang tidak valid membuat FastAPI menggunakan kutipan rujukan.

### Uji provider sebelum serah terima

Untuk OpenAI, gunakan API key proyek OpenAI dan model yang mendukung mode JSON. Simpan kunci provider di environment FastAPI pada `AI_GENERATION_KEY`. Kunci ini berbeda dari `AI_SERVICE_KEY` yang dipakai Express dan skrip berikut.

    python ai/verifikasi_rilis.py http://127.0.0.1:8011

Contoh bawaan memakai katalog simulasi. Jika sudah memasang katalog yang disetujui, berikan `--message` dan `--expect` dengan nama dan harga yang sudah diperiksa. Skrip hanya lulus bila E5 + FAISS aktif, FastAPI mengembalikan mode `generated`, dan fakta yang diharapkan terdapat pada jawaban. Untuk mengecek layanan ter-host, ganti URL loopback dengan URL HTTPS FastAPI.
