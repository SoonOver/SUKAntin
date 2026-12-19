# Rencana Produk SUKAntin: dari Demo ke Aplikasi Siap Pakai

Dokumen ini merangkum opsi, keputusan yang disarankan, dan urutan kerja agar SUKAntin stabil dan siap dipakai di kampus. Kondisi kode sekarang: PWA React lokal (data di `localStorage`, pembayaran dan status pesanan simulasi). APK Tauri sudah disiapkan di `src-tauri/` dan dibangun otomatis oleh GitHub Actions (`.github/workflows/android.yml`).

---

## 1. Batasan yang harus diputuskan dulu

| Pertanyaan | Opsi | Saran |
|---|---|---|
| Siapa pengguna? | Pembeli saja / pembeli + penjual / + admin | Pembeli + penjual + admin ringan |
| Satu aplikasi atau dua? | Satu APK untuk semua peran / APK terpisah pembeli dan penjual | APK terpisah, satu kode bersama |
| Server dipakai atau tidak? | Tanpa server / layanan backend siap pakai / server sendiri | Backend terkelola dulu, pindah ke server sendiri bila perlu |
| Uang sungguhan? | Tetap tunai / QRIS asli lewat payment gateway | Tunai dulu, QRIS menyusul setelah rekening kampus siap |
| Akun pembeli | Tanpa login (anonim) / nomor HP / email kampus | Nomor HP atau login Google kampus |
| Skala | 1 kampus, 4 kantin, puluhan pesanan/jam | Ratusan pesanan/jam aman dengan backend terkelola |

Tanpa server, aplikasi hanya bisa satu perangkat. Aplikasi tidak bisa mengirim pesanan ke penjual, tidak bisa sinkron antar perangkat, dan data hilang bila aplikasi dihapus. Karena itu server diperlukan sebelum dipakai sungguhan.

---

## 2. Opsi server

### Opsi A: Tanpa server (sekarang)
- Cepat, gratis, jalan offline.
- Hanya untuk demo atau pameran.
- Tidak bisa dipakai penjual dan pembeli bersama.

### Opsi B: Layanan backend siap pakai (disarankan untuk mulai)
Contoh: Supabase (PostgreSQL, Auth, Realtime, Storage, Edge Functions), Firebase (Firestore, Auth, FCM), PocketBase (self-host ringan).
- Kelebihan: cepat jadi, autentikasi dan realtime siap, biaya kecil atau gratis untuk skala kampus, tidak perlu urus server.
- Kekurangan: bergantung vendor, aturan keamanan (RLS) harus ditulis benar, fungsi khusus tetap perlu Edge Functions.
- **Rekomendasi: Supabase.** Database SQL cocok untuk pesanan dan laporan penjual. Realtime cocok untuk status pesanan. Storage untuk foto menu. Auth mendukung login HP/Google. RLS menjaga data per peran. HTTP API bisa dipanggil dari WebView Tauri tanpa SDK berat (cukup `fetch` + `@supabase/supabase-js`).

### Opsi C: Server sendiri
Node.js (Fastify/NestJS) atau Go + PostgreSQL + Redis + WebSocket + MinIO/S3.
- Kelebihan: kendali penuh, bisa integrasi langsung dengan sistem kampus.
- Kekurangan: biaya operasional, perlu hosting, monitoring, backup, dan orang yang jaga.
- Pilih jika data wajib di server kampus atau ada integrasi internal.

### Opsi D: Hybrid
Supabase untuk auth + database + storage, lalu server kecil untuk webhook pembayaran dan laporan. Bisa dimigrasi bertahap.

---

## 3. Model data yang disarankan

Minimal tabel berikut (semua dengan `id`, `created_at`, `updated_at`):

- `profiles`: `user_id`, `name`, `phone`, `role` (`pembeli`, `penjual`, `admin`), `stall_id` (untuk penjual).
- `stalls`: `id`, `name`, `category`, `tagline`, `color`, `image_url`, `hours`, `is_open`, `estimate_minutes`, `queue`, `owner_user_id`.
- `menu_items`: `id`, `stall_id`, `name`, `description`, `price`, `prep_minutes`, `image_url`, `type`, `is_available`, `is_popular`.
- `tables`: `id`, `stall_id`/`area`, `number`, `qr_code_value`.
- `orders`: `id` (kode ramah dibaca, mis. `SK-260101-001`), `buyer_user_id`/`buyer_name`, `status`, `payment_method`, `payment_status`, `table_number`, `total`, `note`, `created_at`.
- `order_items`: `order_id`, `menu_item_id`, `name_snapshot`, `price_snapshot`, `qty`, `note`. **Harga harus disalin dari server, bukan dari HP pembeli.**
- `order_status_history`: `order_id`, `status`, `at`, `by_user_id`.
- `payments`: `order_id`, `method`, `amount`, `provider_ref`, `status`, `paid_at`, `refunded_at`.
- `ratings`: `order_id`, `stall_id`, `buyer_user_id`, `stars`, `comment`. Satu rating per kantin per pesanan.

Aturan penting:
- Total pesanan dihitung di server (database function atau Edge Function). Klien tidak boleh menentukan harga akhir.
- Status pesanan hanya berubah lewat fungsi server atau aturan RLS. Pembeli tidak boleh mengubah status. Penjual hanya boleh mengubah pesanan di kantinnya sendiri.
- Penjual tidak boleh membaca data pembeli lain di luar pesanannya.

---

## 4. Aplikasi pembeli, aplikasi penjual, dan versi web

### Satu kode, dua aplikasi
Pisahkan kode jadi paket bersama:
- `packages/core`: tipe data, format rupiah/tanggal, klien API, komponen UI dasar.
- `apps/pembeli`: alur yang ada sekarang (beranda, jelajah, keranjang, bayar, pesanan, rating, scan meja).
- `apps/penjual`: daftar pesanan masuk (realtime + suara/notifikasi), tombol Terima → Proses → Siap, tandai tunai lunas, ubah ketersediaan menu, jam buka/tutup, laporan harian.
- `apps/web`: pembeli versi web (PWA) memakai kode yang sama. Bisa dibuka lewat tautan/QR di meja tanpa pasang APK. Deploy ke Cloudflare Pages/Vercel/GitHub Pages. Penjual juga bisa buka versi web di tablet kasir.

Alternatif paling murah: satu aplikasi dengan gerbang peran setelah login. Tetapi berarti pembeli mengunduh aplikasi berisi fitur penjual, dan penjual melihat UI pembeli. Dua APK dari kode yang sama lebih bersih: `identifier` berbeda (`id.sukantin.app` untuk pembeli, `id.sukantin.penjual` untuk penjual), ikon berbeda, dan workflow GitHub membangun keduanya.

### Fitur khusus penjual (yang belum ada)
- Login penjual dan isolasi data per kantin.
- Daftar pesanan masuk realtime, bedakan pesanan baru, suara dering + getaran.
- Ubah status pesanan: terima, proses, siap (panggil nomor), selesai.
- Tandai pembayaran tunai lunas per kantin.
- Setujui/tolak pembatalan.
- Atur menu habis/tersedia dan jam buka.
- Ringkasan penjualan harian.
- (Opsional) cetak struk thermal Bluetooth.

### Fitur yang perlu ditambah di sisi pembeli
- Login dan sinkron riwayat pesanan antar perangkat.
- Status meja dan nomor antrean dari server.
- Pembayaran QRIS asli + halaman status pembayaran.
- Notifikasi saat status pesanan berubah.
- Penanganan offline: keranjang tetap lokal, pesanan dikirim saat online dan dicegah dobel (idempotency key).

---

## 5. Koneksi, realtime, dan offline

- **Realtime**: langganan WebSocket (Supabase Realtime atau WebSocket sendiri) untuk perubahan `orders` dan `order_status_history`. Fallback polling tiap 10–15 detik bila WebSocket putus.
- **Saat jaringan putus**: aplikasi pembeli tetap menampilkan menu dari cache lokal. Saat membuat pesanan, tombol dinonaktifkan atau pesanan masuk antrean dan dikirim ulang dengan kunci unik. Server menolak duplikat.
- **Penjual wajib online** untuk menerima pesanan. Tampilkan indikator koneksi besar di aplikasi penjual.
- **Kualitas jaringan kampus**: gunakan waktu tunggu pendek, coba ulang dengan jeda bertambah, dan tampilkan pesan jelas, bukan spinner tanpa akhir.
- **Keamanan jaringan**: hanya HTTPS. Jangan aktifkan `usesCleartextTraffic`. Jangan simpan service key di aplikasi; kunci rahasia hanya ada di server/Edge Function.

---

## 6. Pembayaran

- **Tunai**: tetap seperti sekarang, pembeli bayar di kasir, penjual menandai lunas.
- **QRIS asli**: pakai payment gateway (Midtrans, Xendit, atau penyedia QRIS lain).
  - Server membuat transaksi dan menerima webhook. Webhook wajib cek tanda tangan dan nominal.
  - Aplikasi menampilkan QR dari server, lalu memantau status lewat realtime/polling. Jangan pernah menganggap "Saya sudah bayar" dari tombol klik sebagai bukti bayar.
  - Status pesanan otomatis menjadi lunas setelah webhook masuk. Refund dicatat di `payments`.
- **Rekonsiliasi**: laporan harian per kantin dan per metode bayar.

---

## 7. Notifikasi

- **Android 13+**: minta izin notifikasi saat pertama membuka fitur pesanan.
- **Pengiriman**: Firebase Cloud Messaging untuk pembeli (status pesanan) dan penjual (pesanan baru). Butuh `google-services.json` dan plugin FCM di Tauri.
- **Alternatif tanpa FCM**: notifikasi lokal dari WebSocket selama aplikasi hidup. Cukup untuk tahap awal, tetapi tidak berbunyi saat aplikasi ditutup.
- Di APK, pastikan notifikasi tidak bergantung pada service worker (service worker tidak berjalan penuh di WebView Tauri).

---

## 8. Keamanan dan keandalan

- Aktifkan RLS di semua tabel Supabase. Tulis tes: pembeli A tidak bisa membaca pesanan pembeli B; penjual C tidak bisa mengubah menu kantin D.
- Batasi pembuatan pesanan per pengguna (mis. 1 pesanan aktif per meja atau batas laju).
- Validasi input di server: jumlah 1–20, catatan maksimal 120 karakter, nomor meja 1–99, menu harus tersedia.
- Simpan harga dan nama menu sebagai snapshot di `order_items` agar riwayat tidak berubah bila menu diedit.
- Backup database harian (Supabase sudah menyediakan point-in-time recovery di paket berbayar; ekspor manual untuk paket gratis).
- Pantau error: Sentry atau layanan sejenis untuk aplikasi dan server. Catat log webhook pembayaran.
- Versi minimum aplikasi: server menolak aplikasi di bawah versi minimum agar pengguna paksa memperbarui.
- Hapus data pribadi sesuai permintaan pengguna dan kebijakan kampus.

---

## 9. Build APK dan rilis lewat GitHub

Workflow `.github/workflows/android.yml`:
- **Push ke `main` atau tombol manual (debug)**: membangun APK debug yang bisa langsung diinstal ke HP. Hasil ada di tab Actions → Artifact.
- **Push tag `v*` atau manual dengan opsi release**: membangun APK release bertanda tangan.
- Toolchain yang dipasang di runner: Node 22, JDK 21, Android SDK platform 37 + build-tools 37 + NDK 29, Rust dengan target Android, cache Rust.
- Izin kamera `CAMERA` ditambahkan otomatis ke `AndroidManifest.xml` hasil generate.

### Sekali saja: buat keystore rilis
```bash
keytool -genkey -v -keystore upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
base64 -w 0 upload-keystore.jks > keystore.b64
```
Simpan ke Settings → Secrets and variables → Actions di GitHub:
- `ANDROID_KEYSTORE_BASE64`: isi `keystore.b64`
- `ANDROID_KEY_ALIAS`: `upload`
- `ANDROID_KEYSTORE_PASSWORD`: kata sandi keystore
- `ANDROID_KEY_PASSWORD`: kata sandi kunci

Jangan pernah commit file `.jks` atau `.b64`. Simpan cadangan keystore di tempat aman. Tanpa keystore yang sama, pembaruan aplikasi tidak bisa dipasang menimpa versi lama.

### Rilis
1. Naikkan `version` di `package.json`, `src-tauri/Cargo.toml`, dan `src-tauri/tauri.conf.json` (samakan).
2. Commit, lalu `git tag v1.3.0 && git push origin v1.3.0`.
3. Unduh APK dari artifact, atau daftarkan AAB ke Play Store (perlu build tanpa `--apk`).
4. Play Store menangani pembaruan otomatis. Di luar Play Store, Tauri tidak punya updater Android bawaan; gunakan tautan unduh APK dari server atau cek versi manual.

### Verifikasi wajib di HP fisik
- Bagian atas tidak tertutup status bar (edge-to-edge).
- Tombol kembali Android berfungsi (aplikasi sudah memakai `history.pushState`, jadi harusnya ikut menutup sheet).
- Kamera scan meja meminta izin dan bisa dibuka.
- Data tetap ada setelah aplikasi ditutup paksa.

---

## 10. Yang masih kurang di kode saat ini

1. Belum ada server dan login. Pesanan tidak sampai ke penjual.
2. Harga dan total dihitung di perangkat. Harus pindah ke server sebelum dipakai nyata.
3. Pembayaran, status pesanan, pembatalan, dan rating masih simulasi.
4. Pembaca QR otomatis (`BarcodeDetector`) tidak ada di Android WebView. Perlu plugin scan atau kamera + decoder JS.
5. Belum ada aplikasi penjual.
6. Notifikasi belum terkirim; pengaturan hanya menyimpan preferensi.
7. Foto menu masih memakai satu foto per kantin, belum per menu.
8. Ukuran huruf caption 7–9 px terlalu kecil di layar HP.
9. `main.jsx` 1100 baris; pecah per halaman sebelum menambah fitur penjual.
10. Belum ada tes otomatis.

---

## 11. Urutan kerja yang disarankan

**Tahap 1 — APK bisa dipasang (sekarang)**
- Push repo ke GitHub, jalankan workflow, pasang APK debug di HP.
- Uji kamera, status bar, tombol kembali, data lokal.
- Rapikan huruf kecil dan pecah `main.jsx`.

**Tahap 2 — Backend dan login**
- Buat proyek Supabase, tabel dan RLS, impor data menu.
- Ganti `localStorage` pesanan dan menu dengan API. Keranjang tetap lokal.
- Login pembeli (nomor HP/Google) dan penjual (email).

**Tahap 3 — Aplikasi penjual**
- Pecah repo jadi `packages/core`, `apps/pembeli`, `apps/penjual`, `apps/web`.
- Workflow GitHub membangun APK pembeli dan APK penjual.
- Penjual terima/proses/siap, ubah menu, tandai tunai.

**Tahap 4 — Pembayaran dan notifikasi**
- Integrasi QRIS + webhook + status otomatis.
- FCM untuk pembeli dan penjual.

**Tahap 5 — Rilis**
- Keystore, tag `v1.0.0`, uji coba di 1 kantin, lalu buka bertahap.
- Pasang monitoring error dan backup.
