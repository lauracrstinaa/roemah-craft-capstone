# Demo WhatsApp Roemah Craft

Demo memakai nomor tes WhatsApp Cloud API, akun Meta pengelola, dan nomor penerima yang terdaftar sebagai nomor tes. Balasan menggunakan katalog yang sama dengan Uji Asisten di web. Pesan demo tidak dicatat sebagai keluhan di web.

## Aktivasi

1. Buka [Meta for Developers](https://developers.facebook.com/apps/), buat aplikasi dengan use case WhatsApp, lalu buka **API Setup**. Pilih nomor tes dan tambahkan nomor WhatsApp Bimo sebagai penerima tes.
2. Isi variabel berikut pada layanan `roemah-craft-ai` di Render dan deploy.

   | Variabel | Nilai |
   | --- | --- |
   | `WHATSAPP_VERIFY_TOKEN` | Rahasia acak untuk verifikasi URL callback |
   | `WHATSAPP_APP_SECRET` | App Secret dari pengaturan aplikasi Meta |
   | `WHATSAPP_ACCESS_TOKEN` | Token untuk WhatsApp Cloud API. Token tes dapat kedaluwarsa. |
   | `WHATSAPP_PHONE_NUMBER_ID` | ID nomor tes dari Meta |
   | `WHATSAPP_ALLOWED_NUMBERS` | Nomor penerima yang diizinkan dalam format internasional. Pisahkan dengan koma jika lebih dari satu. |

3. Daftarkan callback `https://roemah-craft-ai.onrender.com/whatsapp/webhook` di pengaturan WhatsApp pada aplikasi Meta. Isi verify token yang sama, aktifkan field `messages`, dan pastikan aplikasi berlangganan ke WhatsApp Business Account nomor tes.
4. Dari Meta, kirim pesan tes ke nomor Bimo. Balas dari HP dengan **Berapa harga buket snack varian 2?**. Jawaban seharusnya tampil di thread yang sama. Pastikan nomor yang tidak diizinkan tidak menerima balasan AI.
5. Hidupkan layanan Render sebelum demo jika instance gratis sempat tidur. Pencatatan ID pesan untuk menangani pengiriman ulang berlaku selama instance demo masih berjalan.

Panduan [WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started).
