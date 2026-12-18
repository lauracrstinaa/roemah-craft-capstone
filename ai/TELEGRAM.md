# Asisten Telegram Roemah Craft

Bot privat memakai jawaban katalog dari layanan AI yang juga dipakai web. Chat Telegram tidak masuk ke riwayat, keluhan, atau sentimen pada web.

## Aktivasi

1. Buat bot khusus lewat [BotFather](https://t.me/BotFather) dengan `/newbot`. Gunakan nama **Asisten Roemah Craft**. Simpan token secara privat.
2. Buka Environment pada layanan `roemah-craft-ai` di Render. Tambahkan `TELEGRAM_WEBHOOK_SECRET` dengan nilai acak tersendiri, minimal 32 karakter dengan huruf, angka, garis bawah, atau tanda hubung. Klik **Save and deploy** dan tunggu status **Live**.
3. Jalankan `python ai/aktifkan_telegram.py` dari root repo. Masukkan token BotFather dan secret Render saat diminta. Keduanya diketik melalui prompt tersembunyi. Aplikasi Render tidak memerlukan token BotFather karena Telegram mengirim balasan dari respons webhook.
4. Ibu Herta membuka link bot, menekan **Start**, lalu mengirim `/id`. Set `TELEGRAM_OWNER_IDS` di Render ke ID tersebut. Untuk demo bersama Bimo, masukkan kedua ID dengan koma sebagai pemisah. Simpan dan deploy.
5. Uji dari akun yang diizinkan dengan `/start` dan **Berapa harga buket snack varian 2?**. Uji akun lain dan grup untuk memastikan akses AI dibatasi. Paket gratis Render dapat membutuhkan waktu untuk aktif kembali ketika tidak digunakan.

## Uji lokal

```sh
cd ai
python -m unittest test_telegram_bot
```
