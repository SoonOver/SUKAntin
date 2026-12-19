# SUKAntin · PWA kantin kampus

SUKAntin adalah aplikasi pemesanan kantin berbahasa Indonesia yang dibuat mobile-first untuk browser Android dan pemasangan sebagai PWA.

## Jalankan

```bash
npm install
npm run dev
```

Buat build produksi dengan `npm run build`. Untuk menguji build lokal, jalankan `npm run preview`.

## Pasang di Android

Buka aplikasi melalui alamat HTTPS di Chrome Android, lalu pilih **Pasang di perangkat** dari Profil & pengaturan. Jika tombol pemasangan tidak ditawarkan browser, gunakan menu Chrome **⋮ → Tambahkan ke layar utama / Instal aplikasi**.

## Fitur demo

- Empat kantin dengan pencarian, kategori, filter ketersediaan, dan pengurutan menu.
- Keranjang multi-kantin, kuantitas, catatan pesanan, dan menu favorit.
- Simulasi pembayaran QRIS, Transfer VA, dan Tunai per kantin.
- Status pesanan berurutan, alur pengajuan pembatalan, serta rating.
- Scan QR meja menggunakan kamera bila browser mendukung; tersedia input nomor meja dan simulasi sebagai fallback.
- Keranjang, profil, pesanan, favorit, dan rating disimpan lokal di perangkat. Service worker menyiapkan cache dasar untuk pemakaian saat koneksi terputus.

> Ini PWA demo, bukan APK Android native. Pembayaran, kode QR pembayaran, notifikasi, dan perubahan status dibuat sebagai simulasi sisi-klien; tidak ada transaksi uang sungguhan atau layanan backend.

Foto stok di Kantin C dan D berasal dari Pexels: Kelvin Agustinus dan Gita Nu. Foto lain dibuat khusus untuk tampilan aplikasi.

## Dua aplikasi: Pembeli dan Penjual

Ada dua aplikasi Android terpisah dari kode yang sama persis:

- **Pembeli** — folder root, nama aplikasi `SUKAntin`, ID `id.sukantin.app`.
- **Penjual** — folder `penjual/`, nama aplikasi `SUKAntin Penjual`, ID `id.sukantin.penjual`. Isi `penjual/src` identik dengan `src` di root.

Jalankan dan build aplikasi penjual dengan masuk ke folder `penjual/` dulu (`cd penjual && npm run dev`). Workflow GitHub Actions membangun kedua APK sekaligus (artifact `sukantin-apk-pembeli-...` dan `sukantin-apk-penjual-...`).

## Server Supabase dan pembayaran Midtrans

- Proyek Supabase: `sukantin` (ref `uvonotaevfefgvaefbnb`, region Singapura). Alamat dan kunci publik ada di `src/backend.js`. Skema tabel dan data awal ada di `supabase/schema.sql` dan `supabase/seed.sql` (sudah diterapkan ke proyek).
- Aplikasi mengambil katalog (kantin, menu) dari Supabase. Bila offline atau server gagal, aplikasi memakai data lokal di `src/data.js`.
- Pesanan dan rating disimpan ke Supabase dan disinkronkan realtime. Aplikasi pembeli dan penjual memakai tabel yang sama, jadi pesanan dari satu aplikasi muncul di aplikasi lain.
- Pembayaran memakai Midtrans Snap lewat Edge Function `midtrans-create` dan webhook `midtrans-webhook` (kode di `supabase/functions/`). Selama rahasia `MIDTRANS_SERVER_KEY` belum diisi di Supabase, aplikasi otomatis memakai mode simulasi seperti sebelumnya.
- Untuk mengaktifkan Midtrans: isi rahasia Edge Function `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, dan `MIDTRANS_IS_PRODUCTION` (`false` untuk sandbox) di Supabase Dashboard → Edge Functions → Secrets, lalu daftarkan URL webhook `https://uvonotaevfefgvaefbnb.supabase.co/functions/v1/midtrans-webhook` di dashboard Midtrans.
- Catatan keamanan: saat ini belum ada login, jadi kebijakan RLS mengizinkan aplikasi membaca dan menulis pesanan. Sebelum dipakai publik, tambahkan login (Supabase Auth) dan batasi RLS per pengguna.

## Build APK Android dengan Tauri

Rencana lengkap produk (server, aplikasi penjual, web, pembayaran, rilis) ada di [docs/RENCANA-PRODUK.md](docs/RENCANA-PRODUK.md).

APK dibangun otomatis oleh GitHub Actions di [.github/workflows/android.yml](.github/workflows/android.yml). Push ke `main` menghasilkan APK debug (unduh di tab Actions → Artifact). Tag `v*` menghasilkan APK release bertanda tangan (perlu secrets keystore, lihat rencana produk).

Font sudah disimpan lokal di `public/fonts`, jadi aplikasi tidak butuh internet untuk tampilan. Saat berjalan di Tauri, service worker, status bar palsu, dan tombol "Pasang di perangkat" otomatis disembunyikan.

Siapkan di komputermu (bukan di VM ini):

1. Node.js, Rust (`rustup`), Android Studio + Android SDK (Platform, Platform-Tools, Build-Tools, NDK, Command-line Tools), dan JDK dari Android Studio. Set `JAVA_HOME`, `ANDROID_HOME`, `NDK_HOME`.
2. Target Rust Android: `rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android`.
3. Di folder proyek:

```bash
npm install
npm install -D @tauri-apps/cli@latest
npx tauri init
```

Isi jawaban `tauri init`: app name `SUKAntin`, window title `SUKAntin`, frontend dist `../dist`, dev URL `http://localhost:5173`, before dev command `npm run dev`, before build command `npm run build`.

4. Ubah `src-tauri/tauri.conf.json`: set `"identifier": "id.sukantin.app"` (jangan `com.tauri.dev`) dan `"productName": "SUKAntin"`. Pastikan `app.windows[0]` punya `"width": 390, "height": 844, "resizable": false`.
5. Tambah izin kamera di `src-tauri/gen/android/app/src/main/AndroidManifest.xml`, di dalam `<manifest>` dan di luar `<application>`:

```xml
<uses-permission android:name="android.permission.CAMERA" />
```

6. Inisialisasi dan build APK:

```bash
npx tauri android init
npx tauri android build --apk
```

APK ada di `src-tauri/gen/android/app/build/outputs/apk/universal/release/`.

### Catatan APK

- Scan QR otomatis memakai `BarcodeDetector` yang belum ada di Android WebView. Di APK, kamera tetap bisa dibuka, tetapi pembacaan QR perlu plugin scan (mis. `tauri-plugin-barcode-scanner`) atau input nomor meja manual.
- Tauri Android memakai edge-to-edge. Uji di HP: bagian atas tidak boleh tertutup status bar. Kalau tertutup, tambahkan padding atas tetap di `.is-tauri .status-bar`.
- `localStorage` tersimpan di WebView aplikasi. Data hilang jika pengguna menghapus data aplikasi.
- Untuk Play Store, build AAB dengan `npx tauri android build` (tanpa `--apk`) dan tanda tangani dengan keystore rilis.
