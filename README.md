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
