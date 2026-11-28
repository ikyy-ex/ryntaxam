# RyntaxAM — Paket deploy Netlify + Supabase

Paket ini mempertahankan tampilan HTML yang diberikan dan menambahkan tiga Netlify Functions yang dibutuhkan oleh frontend: `/api/status`, `/api/send`, dan `/api/verif`.

## 1. Siapkan Supabase
1. Buat project di Supabase.
2. Buka **SQL Editor**.
3. Jalankan seluruh isi `supabase/schema.sql`.
4. Buka **Project Settings → API**. Siapkan Project URL, anon/public key, dan service_role key.

## 2. Atur autentikasi email Supabase
1. Buka **Authentication → URL Configuration**.
2. Set Site URL ke URL deploy Netlify, misalnya `https://nama-situs.netlify.app`.
3. Tambahkan URL yang sama ke Redirect URLs.
4. Pastikan provider **Email** aktif.
5. Periksa template email Magic Link. Gunakan tautan konfirmasi bawaan Supabase (`{{ .ConfirmationURL }}`), jangan mengubahnya menjadi tautan pihak ketiga.
6. Untuk pengiriman email produksi yang andal, konfigurasi SMTP kustom di Supabase Authentication → SMTP Settings. Tanpa SMTP kustom, batasan email bawaan Supabase dapat berlaku.

## 3. Deploy ke Netlify
1. Upload/commit seluruh isi folder ini ke satu repository GitHub.
2. Di Netlify pilih **Add new site → Import an existing project** lalu pilih repository.
3. Build command boleh dikosongkan; Publish directory `.`; Functions directory sudah ditentukan di `netlify.toml`.
4. Tambahkan environment variables berikut di **Site configuration → Environment variables**:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SITE_URL` (URL Netlify final, tanpa slash di akhir)
   - `HASH_SECRET` (string acak panjang, minimal 32 karakter)
5. Deploy ulang setelah semua environment variables tersimpan.

**Penting:** `SUPABASE_SERVICE_ROLE_KEY` hanya boleh berada di environment Netlify Functions. Jangan menaruhnya di `index.html`, JavaScript browser, GitHub, atau file `.env` yang ikut dipublikasikan.

## 4. Cara kerja
- `/api/send`: meminta Supabase Auth mengirim magic link ke email.
- `/api/verif`: memvalidasi token/link, mencocokkan email, lalu mencatat pemakaian harian secara atomik.
- `/api/status`: membaca status kunci, kuota global, dan apakah alamat jaringan ini sudah memakai kuota hari ini.
- Kuota default adalah 100 aktivasi per hari dan reset berdasarkan tanggal Asia/Jakarta.
- Riwayat pada tab Riwayat di HTML asal masih tersimpan di browser pengguna (`localStorage`), bukan riwayat terpusat di database.

## 5. Mengunci website / mengubah kuota
Di Supabase SQL Editor:
```sql
-- Kunci website
update public.app_settings set locked = true, updated_at = now() where id = 1;

-- Buka kembali
update public.app_settings set locked = false, updated_at = now() where id = 1;

-- Ubah kuota global per hari
update public.app_settings set daily_quota = 250, updated_at = now() where id = 1;
```
Paket HTML asal **belum memiliki halaman/panel admin**. Pengaturan admin di versi ini dilakukan melalui SQL Supabase. Jangan menganggap panel admin sudah tersedia.

## 6. Uji setelah deploy
- Buka `https://DOMAIN-ANDA/api/status` — seharusnya mengembalikan JSON status.
- Coba kirim link ke email sungguhan yang dapat kamu akses.
- Buka email dan salin tautan magic link lengkap, lalu tempel di halaman RyntaxAM.
- Pastikan aktivasi sukses dan baris baru muncul di tabel `daily_usage`.

## Catatan teknis dan batasan
- Pembatasan satu aktivasi per hari menggunakan kombinasi email dan hash alamat IP. Pengguna dalam satu jaringan Wi-Fi yang sama dapat berbagi batas IP; ini disengaja sebagai proteksi sederhana, tetapi bisa membatasi beberapa orang dalam satu jaringan.
- Browser history pada HTML sumber bersifat lokal per perangkat. Menghapus data browser akan menghapus tampilan riwayat lokal, tetapi catatan kuota server tetap ada.
- Status “VIP aktif” di halaman ini merupakan status aktivasi email yang dicatat aplikasi. Ini bukan integrasi langganan/pembayaran dan tidak memberikan hak akses ke layanan eksternal.
- Sebelum digunakan publik, uji alur email pada domain final dan periksa Netlify Function logs jika terjadi error.
