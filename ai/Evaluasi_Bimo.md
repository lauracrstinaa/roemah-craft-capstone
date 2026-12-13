# Evaluasi model Bimo

Validasi silang lima lipatan terstratifikasi pada data latih. Pemilihan memakai macro-F1 validasi. Jika seri, konfigurasi pertama dipilih. Precision, recall dan F1 di bawah adalah rata-rata makro. Prediksi kosong dihitung salah.

## intent

Latih per kelas {'informasi_produk': 34, 'cara_pemesanan': 34, 'keluhan': 34, 'informasi_usaha': 34}. Uji per kelas {'informasi_produk': 7, 'cara_pemesanan': 7, 'keluhan': 7, 'informasi_usaha': 7}. Model memakai prior seragam tanpa resampling. Macro-F1 memberi bobot yang sama untuk setiap kelas.

| Fitur | Alpha | F1 validasi | Akurasi uji | Precision uji | Recall uji | F1 uji |
|---|---:|---:|---:|---:|---:|---:|
| unigram | 1 | 0.926 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram | 0.5 | 0.926 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram | 2 | 0.926 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 1 | 0.926 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram (dipakai) | 0.5 | 0.934 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 2 | 0.926 | 1.000 | 1.000 | 1.000 | 1.000 |

Bobot contoh simulasi DS saat pelatihan: 0.125. Holdout simulasi DS: 20 contoh dari 5 keluarga produk (boneka mini wisuda, dekorasi meja lamaran, jasa hias seserahan, kartu ucapan polos bonus buket, plastik cellophane). Macro-F1: 1.000.
Contoh dari keluarga produk DS yang sama tetap di lipatan validasi yang sama. Holdout memakai keluarga dan pola kalimat simulasi terpisah. Data ini tidak mengukur pesan pelanggan nyata.

## sentimen

Latih per kelas {'positif': 30, 'negatif': 30}. Uji per kelas {'positif': 7, 'negatif': 7}. Model memakai prior seragam tanpa resampling. Macro-F1 memberi bobot yang sama untuk setiap kelas.

| Fitur | Alpha | F1 validasi | Akurasi uji | Precision uji | Recall uji | F1 uji |
|---|---:|---:|---:|---:|---:|---:|
| unigram (dipakai) | 1 | 0.900 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram | 0.5 | 0.900 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram | 2 | 0.900 | 0.929 | 0.938 | 0.929 | 0.928 |
| unigram + bigram | 1 | 0.900 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 0.5 | 0.900 | 0.929 | 0.938 | 0.929 | 0.928 |
| unigram + bigram | 2 | 0.900 | 0.929 | 0.938 | 0.929 | 0.928 |

Bobot contoh simulasi DS saat pelatihan: 0.125. Holdout simulasi DS: 10 contoh dari 5 keluarga produk (boneka mini wisuda, dekorasi meja lamaran, jasa hias seserahan, kartu ucapan polos bonus buket, plastik cellophane). Macro-F1: 1.000.
Contoh dari keluarga produk DS yang sama tetap di lipatan validasi yang sama. Holdout memakai keluarga dan pola kalimat simulasi terpisah. Data ini tidak mengukur pesan pelanggan nyata.
