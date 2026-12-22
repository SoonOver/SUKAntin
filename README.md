# SUKAntin

Aplikasi pemesanan kantin kampus. Pembeli memesan menu dari beberapa kantin sekaligus, penjual mengelola pesanan dan menu dari aplikasi terpisah, dan keduanya tersinkron realtime lewat Supabase.

Tersedia sebagai PWA (web) dan APK Android lewat Tauri. Bahasa Indonesia, mobile-first.

**Demo web:** https://soonover.github.io/SUKAntin/ · aplikasi penjual di [`/penjual/`](https://soonover.github.io/SUKAntin/penjual/)
Demo pembeli berjalan penuh secara lokal (tanpa database); dashboard penjual demo menampilkan data contoh tanpa mengirim aksi ke server. Fitur server hanya aktif di aplikasi aslinya.

## Tampilan

<p align="center">
  <img src="assets/screenshots/01-beranda.png" width="18%" alt="Beranda pembeli" />
  <img src="assets/screenshots/02-menu.png" width="18%" alt="Jelajah menu" />
  <img src="assets/screenshots/03-kantin.png" width="18%" alt="Detail kantin" />
  <img src="assets/screenshots/04-keranjang.png" width="18%" alt="Keranjang multi-kantin" />
  <img src="assets/screenshots/08-profil.png" width="18%" alt="Profil dan pengaturan" />
</p>
<p align="center">
  <img src="assets/screenshots/05-checkout.png" width="18%" alt="Checkout" />
  <img src="assets/screenshots/06-pesanan.png" width="18%" alt="Daftar pesanan" />
  <img src="assets/screenshots/07-detail-pesanan.png" width="18%" alt="Detail pesanan" />
  <img src="assets/screenshots/09-login-penjual.png" width="18%" alt="Masuk aplikasi penjual" />
</p>

## Presentasi 3D

Presentasi akhir IMK (Kelompok 9) berupa animasi 3D interaktif:
[**Buka presentasi 3D**](https://soonover.github.io/SUKAntin/presentation/sukantinppt.html)

Sumbernya ada di [`public/presentation/`](public/presentation/sukantinppt.html) dan ikut ter-deploy bersama demo web.

## Fitur

**Pembeli**
- Empat kantin dengan pencarian, kategori, filter ketersediaan, dan pengurutan menu
- Keranjang multi-kantin, catatan pesanan, dan menu favorit
- Checkout terpecah per kantin dengan harga dihitung ulang di server
- Pembayaran QRIS / Transfer VA lewat Midtrans, atau tunai di kasir
- Status pesanan berurutan, cek status publik dengan kode + token struk, dan rating
- Scan QR meja lewat kamera, dengan input nomor meja sebagai cadangan

**Penjual**
- Dashboard pesanan realtime: terima, proses, siap diambil, selesai
- Tandai menu habis atau tersedia lagi
- Laporan harian: nilai pesanan, uang diterima, per metode pembayaran, dan status pesanan

## Teknologi

React 19 + Vite · Supabase (Postgres + RLS, Realtime, Auth, Edge Functions) · Midtrans Snap · Tauri v2 untuk APK Android.

## Struktur proyek

```
src/        aplikasi pembeli (PWA)
penjual/    aplikasi penjual
admin/      dashboard operator (lokal, service key hanya di server)
supabase/   skema SQL, seed, Edge Function pembayaran
src-tauri/  pembungkus Android pembeli (Tauri)
assets/     screenshot dokumentasi
.github/    workflow build APK dan demo GitHub Pages
```

## Menjalankan

```bash
npm install
npm run dev            # pembeli penuh (Supabase) -> http://localhost:5173
npm run dev:demo       # pembeli demo (tanpa database)

cd penjual
npm install
npm run dev            # penjual penuh (Supabase) -> http://localhost:5174
npm run dev:demo       # penjual demo (data contoh)
```

Build penuh: `npm run build`. Build demo tanpa database: `npm run build:demo` (memakai `.env.demo`). APK Android selalu dibangun sebagai versi penuh oleh `android.yml`; demo hanya dipakai untuk GitHub Pages.

Aplikasi penuh membutuhkan proyek Supabase yang sudah menerapkan `supabase/schema.sql` + `seed.sql`, mengaktifkan anonymous sign-in, akun penjual dengan profil (`role='penjual'`, `stall_id`), dan Edge Function Midtrans. Tanpa itu aplikasi tetap terbuka, tetapi pembuatan pesanan dan login penjual akan gagal.

Test dan lint (dari root):

```bash
npm test        # Vitest + Testing Library
npm run lint    # ESLint
```

Untuk tautan struk yang dibagikan dari APK, set `VITE_PUBLIC_APP_URL` ke URL deployment publik (lihat `.env.example`).

## Dashboard admin

Dashboard operator untuk mengelola kantin, akun penjual, dan memantau alur pesanan sebagai diagram node.

```bash
cd admin
npm install
npm run dev        # http://127.0.0.1:8787
```

Isi `admin/.env` dari `admin/.env.example`. Service role key hanya dibaca server lokal dan tidak pernah dikirim ke browser. Detail deployment ada di [`admin/README.md`](admin/README.md).

## Backend dan pembayaran

- Proyek Supabase `sukantin` (`uvonotaevfefgvaefbnb`). URL dan kunci publishable ada di `src/backend.js` dan `penjual/src/backend.js`; keamanan dijaga RLS di server.
- Skema, RLS, RPC, dan data awal ada di `supabase/schema.sql` dan `supabase/seed.sql`. Terapkan lewat Supabase SQL Editor (idempoten, aman diulang).
- Pembeli memakai sesi anonim Supabase (aktifkan Auth -> Anonymous), penjual masuk dengan email + kata sandi.
- Pembayaran memakai Midtrans Snap lewat Edge Function `midtrans-create` dan webhook `midtrans-webhook` di `supabase/functions/`. Tanpa `MIDTRANS_SERVER_KEY`, aplikasi memakai simulasi pembayaran lokal.

## Build APK Android

APK dibangun otomatis oleh GitHub Actions ([`android.yml`](.github/workflows/android.yml)): push ke `main` menghasilkan APK debug (artifact), tag `v*` menghasilkan APK release bertanda tangan. Build lokal membutuhkan Android SDK/NDK lalu `npx tauri android init` dan `npx tauri android build --apk`.

## Kredit

Foto stok di Kantin C dan D berasal dari Pexels: Kelvin Agustinus dan Gita Nu. Foto lain dibuat khusus untuk tampilan aplikasi.
