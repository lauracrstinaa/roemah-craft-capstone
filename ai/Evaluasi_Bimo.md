# Evaluasi model Bimo

Validasi silang lima lipatan terstratifikasi pada data latih simulasi. Pemilihan memakai macro-F1 validasi. Jika seri, konfigurasi pertama dipilih. Precision, recall dan F1 di bawah adalah rata-rata makro. Prediksi kosong dihitung salah.

## intent

Latih per kelas {'informasi_produk': 14, 'cara_pemesanan': 14, 'keluhan': 14, 'informasi_usaha': 14}. Uji per kelas {'informasi_produk': 2, 'cara_pemesanan': 2, 'keluhan': 2, 'informasi_usaha': 2}. Kelas seimbang sehingga memakai prior seragam tanpa resampling.

| Fitur | Alpha | F1 validasi | Akurasi uji | Precision uji | Recall uji | F1 uji |
|---|---:|---:|---:|---:|---:|---:|
| unigram | 1 | 0.799 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram | 0.5 | 0.801 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram (dipakai) | 2 | 0.819 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 1 | 0.782 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 0.5 | 0.801 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 2 | 0.801 | 1.000 | 1.000 | 1.000 | 1.000 |

## sentimen

Latih per kelas {'positif': 10, 'negatif': 10}. Uji per kelas {'positif': 2, 'negatif': 2}. Kelas seimbang sehingga memakai prior seragam tanpa resampling.

| Fitur | Alpha | F1 validasi | Akurasi uji | Precision uji | Recall uji | F1 uji |
|---|---:|---:|---:|---:|---:|---:|
| unigram (dipakai) | 1 | 0.520 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram | 0.5 | 0.479 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram | 2 | 0.520 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 1 | 0.479 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 0.5 | 0.437 | 1.000 | 1.000 | 1.000 | 1.000 |
| unigram + bigram | 2 | 0.479 | 1.000 | 1.000 | 1.000 | 1.000 |
