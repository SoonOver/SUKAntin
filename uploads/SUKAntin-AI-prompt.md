# PROMPT: Rekonstruksi Aplikasi SUKAntin (High-Fidelity → Implementasi)

> Prompt serba-detail hasil ekstraksi langsung dari file Figma `SUKAntins.fig`
> (5.718 node, 680 tipe skema, 464 variabel, 736 interaksi prototipe).
> Tempel seluruh dokumen ini ke AI frontier. Semua string UI berbahasa Indonesia dan harus dipertahankan apa adanya.

---

## 1. PERAN

Kamu adalah **senior product designer + front-end engineer** yang spesialis membangun aplikasi mobile berkualitas produksi. Kamu menerima spesifikasi lengkap sebuah prototipe Figma high-fidelity dan harus merekonstruksinya menjadi aplikasi yang berjalan, pixel-accurate terhadap spesifikasi ini, lengkap dengan semua state dan alur interaktifnya.

## 2. TUGAS

Bangun ulang aplikasi **SUKAntin** (pemesanan makanan kantin kampus) sebagai aplikasi mobile. Target default: **React + TypeScript + Tailwind CSS** (mobile-first, lebar viewport 390 px), dengan state management untuk alur keranjang–pembayaran–pesanan. Jika stack lain diminta, pertahankan struktur, token desain, dan perilaku yang sama.

Keluaran yang diminta:

1. Struktur proyek lengkap dan bisa dijalankan (`npm install && npm run dev`).
2. Semua 45 layar yang tercantum di Bagian 7, masing-masing sebagai route/state yang dapat dicapai.
3. Sistem desain sebagai token (warna, tipografi, radius, spasi) di Bagian 4.
4. Semua interaksi di Bagian 8 (navigasi, overlay, dan aksi yang mengubah variabel).
5. Data contoh dari Bagian 9 (kantin, menu, harga, pesanan) dipisah dalam satu modul data.
6. Aset gambar di Bagian 10 diganti placeholder yang proporsinya sama bila file asli tidak tersedia.

## 3. RINGKASAN PRODUK

- **Nama produk:** SUKAntin (logo: wordmark "SUKAntin", "Antin" berwarna abu-biru, ikon atap/rumah di kanan atas).
- **Jenis:** aplikasi mobile pemesanan makanan dari 4 kantin kampus (Kantin A–D).
- **Latar file:** "KantinKu (Hi-Fi)" · diekspor 19 Desember 2026 · kanvas 10.375 × 3.411 px.
- **Bahasa UI:** Indonesia informal ("kamu", "Yuk", "Keranjangmu").
- **Struktur:** 45 layar HP 390 × 844 + halaman "Internal Only Canvas" berisi 10 set variabel dan komponen status.
- **Alur inti:** Beranda → pilih kantin/menu → tambah ke keranjang → checkout → bayar (QRIS / Transfer VA / Tunai) → status pesanan (Diterima → Diproses → Siap) → rating, dengan cabang pembatalan pesanan, pencarian, dan scan QR meja.

## 4. SISTEM DESAIN

### 4.1 Warna (urut frekuensi pemakaian di file)

| Peran | Hex | Catatan |
|---|---|---|
| Teks utama / near-black | `#21242B` | 1.224 pemakaian |
| Permukaan / kartu | `#FFFFFF` | 1.024 |
| Teks sekunder / abu | `#5E6673` | 757 (ada varian `#5F6673`, `#535962`, `#4F5663`) |
| **Brand orange** | `#D9470F` | 373 — aksen utama, tombol, harga |
| Krem latar 1 | `#F5EDE3` | 164 |
| Krem latar 2 | `#E8D6C7` | 164 |
| Krem latar 3 | `#FCEBDE` | 160 |
| Krem latar 4 | `#FCEBE0` | 160 |
| Krem latar 5 / stroke | `#EBE3DB` | 231 sebagai stroke |
| Oranye muda | `#FFF7F0` / `#FFE8D9` | kartu hangat |
| Kuning aksen | `#F59E0A` | 22 |
| Merah error | `#E03030` | 11 |
| Hijau sukses | `#2E9E45` | 10 |
| Hijau kantin B | `#457845` | warna badge "KB" |
| Cokelat tua | `#712000` | badge "KANTIN A" |

Latar kanvas Figma sendiri `#E5E5E5`. Tidak ada gradient sama sekali di file ini (0 gradient paint) — semua warna solid.

### 4.2 Tipografi

- **Font utama:** Plus Jakarta Sans (Bold, Medium, Regular, ExtraBold). Inter hanya dipakai 4 teks (sisa tempelan).
- **Skala yang benar-benar dipakai:** 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 28, 29, 30, 31, 34, 36, 40 px.
- **Paling sering:** 11 px Medium (702×), 15 px Bold (554×), 13 px Bold (258×), 14 px Bold (207×), 16 px Bold (203×), 12 px Medium (126×), 30 px Bold (51×).
- **Line height dominan:** 125% dan 130% (RAW 1.25 / 1.3); sebagian 100% (PERCENT) dan beberapa nilai px (15–35).
- **Letter spacing:** 0% untuk hampir semua teks.
- Ukuran judul layar ~15–16 Bold; heading besar 19–24 ExtraBold; teks body 11–13 Medium; caption 9–11.

### 4.3 Radius sudut

`16 px` (291×) · `12 px` (221×) · `18 px` (174×) · `8 px` (168×) · `14 px` (62×) · `28 px` (40×, sheet/pill) · `20 px` (22×) · `10 px` (17×) · `24 px` (14×) · `22 px`, `4 px`, `2 px` sesekali.

### 4.4 Efek & lain-lain

- Effects: 6× `BACKGROUND_BLUR` (header/sheet transparan), 2× `DROP_SHADOW`.
- Opacity hampir selalu 1.0; hanya segelintir state redup (0.44–0.9).
- Stroke tipis dengan warna `#EBE3DB` / `#FCEBE0` untuk garis kartu, `#D9470F` untuk outline aktif.
- Tinggi layar 844 px, lebar 390 px; padding konten utama umumnya 16–24 px kiri-kanan.

### 4.5 Komponen & variabel

- **2 komponen (SYMBOL):** `Status=Tambah` dan `Status=Dipilih` (9 instance dipakai).
- **464 variabel** dalam 10 koleksi (9 koleksi berisi variabel), mis.:
  - `Keranjang · Baris catatan tambahan` (240)
  - `SUKAntin · Item keranjang` (65)
  - `SUKAntin · Status prototipe` (58)
  - `Pembayaran Tunai · per kantin` (37)
  - `Pesanan Saya` (28)
  - `Rating prototipe` (19)
  - `SUKAntin · Popup pesanan` (11)
  - `Pesanan siap · dinamis` (4)
  - `Popup Catatan Pesanan` (2)

Variabel ini menggerakkan logika prototipe, contoh nama kunci:

`Keranjang/Jumlah item`, `Keranjang/Total tampil`, `Pembayaran/Metode`, `Pembayaran/Pilih QRIS`, `Pembayaran/Pilih Transfer`, `Pembayaran/Pilih Tunai`, `Pesanan/Total pembayaran`, `Pesanan/Status Kantin A`, `Pembatalan/Alasan dipilih`, `Rating/Kantin A bintang 1`, `Item/Tampilkan Nasi Goreng Spesial`, `Item/Jumlah Es Teh Manis · Kantin A`.

## 5. TATA LETAK KANVAS

45 layar 390 × 844 (plus 1 frame bantu prototipe 112 × 62 dan logo) disusun dalam 4 baris di kanvas (untuk konteks; tidak perlu direplikasi):
- Baris y≈561: 24 frame, dari x=0 sampai x=9985.
- Baris y≈1508: 15 frame, dari x=8 sampai x=6242.
- Baris y≈2567: 6 frame, dari x=0 sampai x=2190.
- Baris y≈4101: 1 frame, dari x=900 sampai x=900.

## 6. INVENTARIS LAYAR

| # | Layar | Ukuran | Node | Disembunyikan |
|---|---|---|---|---|
| 1 | FINAL · 1 Beranda SUKAntin | 390×844 | 126 | 2 |
| 2 | Menu · Semua Kantin | 390×844 | 183 | 1 |
| 3 | Menu · Kantin A | 390×844 | 90 | 0 |
| 4 | Menu · Kantin B | 390×844 | 59 | 0 |
| 5 | Menu · Kantin C | 390×844 | 67 | 0 |
| 6 | Menu · Kantin D | 390×844 | 67 | 0 |
| 7 | FINAL · 3 Keranjang & Pembayaran | 390×844 | 1736 | 97 |
| 8 | FINAL · 4 Pembayaran QRIS | 390×844 | 34 | 0 |
| 9 | FINAL · 5 Pembayaran Transfer VA | 390×844 | 35 | 0 |
| 10 | FINAL · 6 Pembayaran Tunai | 390×844 | 74 | 7 |
| 11 | FINAL · 13 Daftar Pesanan | 390×844 | 81 | 18 |
| 12 | FINAL · 8 Status Pesanan Diterima | 390×844 | 45 | 6 |
| 13 | FINAL · 8 Status Pesanan Diproses | 390×844 | 42 | 3 |
| 14 | FINAL · 11 Pembatalan Disetujui | 390×844 | 19 | 0 |
| 15 | FINAL · 12 Selesai & Rating | 390×844 | 38 | 13 |
| 16 | FINAL · 15 Keranjang Kosong | 390×844 | 26 | 0 |
| 17 | FINAL · 16 Scan QR Meja | 390×844 | 20 | 0 |
| 18 | FINAL · 8 Status Pesanan Diproses · Kantin D #1 | 390×844 | 43 | 5 |
| 19 | FINAL · Pesanan siap · Dinamis | 390×844 | 101 | 21 |
| 20 | Keranjang · Pembayaran terbuka | 390×844 | 1757 | 101 |
| 21 | FINAL · Rating Kantin B #4 | 390×844 | 38 | 13 |
| 22 | FINAL · Rating Kantin C #2 | 390×844 | 25 | 0 |
| 23 | FINAL · Rating Kantin D #1 | 390×844 | 25 | 0 |
| 24 | Popup · Rating terkirim | 390×844 | 7 | 0 |
| 25 | Popup · Tambah ke keranjang | 390×844 | 34 | 0 |
| 26 | Popup Tambah menu | 390×844 | 5 | 0 |
| 27 | Popup · Konfirmasi meja | 390×844 | 9 | 0 |
| 28 | Popup · QR meja tidak terbaca | 390×844 | 9 | 0 |
| 29 | QRIS · Pratinjau kode | 390×844 | 7 | 0 |
| 30 | Transfer VA · Lihat nomor | 390×844 | 6 | 0 |
| 31 | Pembayaran QRIS · Konfirmasi batal | 390×844 | 47 | 0 |
| 32 | Pembayaran Transfer VA · Konfirmasi batal | 390×844 | 50 | 0 |
| 33 | FINAL · 7 Popup Pembayaran Berhasil | 390×844 | 40 | 31 |
| 34 | FINAL · 9 Popup Batalkan Pesanan | 390×844 | 35 | 4 |
| 35 | FINAL · 10 Popup Menunggu Persetujuan | 390×844 | 19 | 0 |
| 36 | Popup · QRIS kedaluwarsa | 390×844 | 15 | 0 |
| 37 | Catatan pesanan | 390×844 | 11 | 0 |
| 38 | Popup · Tunai · Kantin dibayar | 390×844 | 8 | 0 |
| 39 | Popup · Tidak bisa batalkan pesanan | 390×844 | 11 | 0 |
| 40 | FINAL · Pencarian menu | 390×844 | 31 | 2 |
| 41 | FINAL · Hasil pencarian · ayam | 390×844 | 33 | 2 |
| 42 | FINAL · Hasil pencarian · es teh | 390×844 | 33 | 2 |
| 43 | FINAL · Pencarian · tidak ada hasil | 390×844 | 23 | 0 |
| 44 | FINAL · Pembayaran QRIS gagal | 390×844 | 15 | 0 |
| 45 | FINAL · Pembatalan ditolak | 390×844 | 8 | 0 |
| 46 | Tambah menu · Prototipe (frame bantu, bukan layar) | 112×62 | 6 | 0 |

## 7. SPESIFIKASI PER LAYAR

Format: setiap baris teks dikelompokkan per pita vertikal (y) sesuai posisi aslinya di layar. `[PJS B 16]` = Plus Jakarta Sans Bold 16 px; `(h)` = layer tersembunyi.

### 7.1 FINAL · 1 Beranda SUKAntin

Posisi kanvas: (0, 561) · 390×844 px · 126 node (2 hidden).
Warna dominan: `#FFFFFF`×20 · `#5E6673`×10 · `#21242B`×8 · `#D9470F`×7 · `#F59E0A`×4 · `#535962`×3
Radius dominan: 16px×7 · 14px×4 · 8px×4 · 20px×2 · 10px×1
Gambar: 12 image fill (dd699de585…×1, d16e442c26…×1, da6669882e…×1, c06711e67d…×1)

- y≈74: `⌕` [PJS B 20] · `Cari menu makanan...` [PJS R 13]
- y≈143: `KANTIN A` [Inter B 10]
- y≈162: `Menu Baru!` [Inter B 31]
- y≈201: `Yuk, cobain nasi ayam geprek.` [Inter M 13]
- y≈336: `Menu` [PJS B 12] · `Pesanan` [PJS B 12] · `Scan QR meja` [PJS B 12]
- y≈388: `Kantin` [PJS XB 19]
- y≈418: `KA` [PJS B 20] (h) · `KB` [PJS B 20] (h)
- y≈534: `Kantin A` [PJS B 15] · `Kantin B` [PJS B 15]
- y≈558: `Makanan Lezat` [PJS M 12] · `Aneka minuman` [PJS M 12]
- y≈578: `★ 5.0` [PJS B 12] · `★ 4.8` [PJS B 12]
- y≈599: `Antrean 5` [PJS M 12] · `Antrean 3` [PJS M 12]
- y≈751: `Kantin C` [PJS B 15] · `Kantin D` [PJS B 15]
- y≈775: `Bakso, mi ayam & soto` [PJS M 12] · `Aneka camilan` [PJS M 12]
- y≈795: `★ 4.7` [PJS M 12] · `★ 4.9` [PJS M 12]
- y≈810: `Beranda` [PJS B 11] · `Menu` [PJS M 11] · `Pesanan` [PJS M 11] · `Keranjang` [PJS M 11]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → Menu · Semua Kantin (NAVIGATE) ; ON_CLICK → Menu · Kantin C (NAVIGATE) ; ON_CLICK → Menu · Kantin D (NAVIGATE) ; ON_CLICK → Menu · Kantin B (NAVIGATE) ; ON_CLICK → FINAL · Pencarian menu (NAVIGATE) ; ON_CLICK → Menu · Kantin A (NAVIGATE) ; ON_CLICK → FINAL · 16 Scan QR Meja (NAVIGATE)

### 7.2 Menu · Semua Kantin

Posisi kanvas: (446, 561) · 390×844 px · 183 node (1 hidden).
Warna dominan: `#FFFFFF`×34 · `#D9470F`×23 · `#535962`×15 · `#21242B`×14 · `#FFE8DB`×1
Radius dominan: 16px×9 · 12px×9 · 14px×4
Gambar: 12 image fill (6d86a8a07f…×3, dd699de585…×1, d16e442c26…×1, 369ced6d9a…×1)

- y≈67: `Menu` [PJS XB 29]
- y≈105: `Pilih makanan dari kantin favoritmu.` [PJS M 13]
- y≈148: `Kantin A` [PJS XB 19] · `Lihat selengkapnya` [PJS B 12]
- y≈320: `Nasi Goreng Spesial` [PJS B 13] · `Nasi Ayam Geprek` [PJS B 13]
- y≈346: `Rp 15.000` [PJS XB 14] · `Rp 12.000` [PJS XB 14]
- y≈366: `10 mnt` [PJS M 11] · `5 mnt` [PJS M 11]
- y≈416: `Kantin B` [PJS XB 19]
- y≈560: `Mie Goreng` [PJS B 13]
- y≈588: `Es Teh Manis` [PJS B 13] · `Rp 10.000` [PJS XB 14] · `Es Jeruk` [PJS B 14]
- y≈606: `8 mnt` [PJS M 11] · `Rp 5.000` [PJS XB 14] · `Rp 7.000` [PJS XB 14]
- y≈632: `4 mnt` [PJS M 11] · `3 mnt` [PJS M 11]
- y≈684: `Kantin C` [PJS XB 20] · `Lihat selengkapnya` [PJS B 13]
- y≈713: `Antrean 5 orang` [PJS M 12]
- y≈810: `Beranda` [PJS M 11] · `Menu` [PJS B 11] · `Pesanan` [PJS M 11] · `Keranjang` [PJS M 11]
- y≈877: `Bakso Jumbo` [PJS B 14] · `Soto Ayam` [PJS B 14]
- y≈902: `Rp 17.000` [PJS XB 14]
- y≈973: `Kantin D` [PJS XB 20]
- y≈1002: `Antrean 3 orang` [PJS M 12]
- y≈1166: `Risol` [PJS B 14] · `Martabak Telur` [PJS B 14]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → FINAL · 1 Beranda SUKAntin (NAVIGATE) ; ON_CLICK → Menu · Kantin D (NAVIGATE) ; ON_CLICK → Popup · Tambah ke keranjang (OVERLAY) ; ON_CLICK → Status=Dipilih (SWAP_STATE) ; ON_CLICK → Menu · Kantin C (NAVIGATE) ; ON_CLICK → Menu · Kantin B (NAVIGATE) ; ON_CLICK → Menu · Kantin A (NAVIGATE)

### 7.3 Menu · Kantin A

Posisi kanvas: (877, 561) · 390×844 px · 90 node (0 hidden).
Warna dominan: `#FFFFFF`×19 · `#21242B`×17 · `#5E6673`×16 · `#D9470F`×8 · `#E03030`×1
Radius dominan: 16px×8 · 20px×7 · 12px×7
Gambar: 8 image fill (6d86a8a07f…×3, d82b42957d…×1, b3ce637b60…×1, f412020bdb…×1)

- y≈16: `‹` [PJS B 30]
- y≈66: `Kantin A` [PJS XB 24]
- y≈100: `★ 5.0  ·  Antrean 5 orang  ·  Estimasi 20 mnt` [PJS M 12]
- y≈281: `Nasi & mi` [PJS B 16] · `7 pilihan` [PJS M 12]
- y≈320: `Nasi Goreng Spesial` [PJS B 15]
- y≈343: `Nasi goreng dengan telur, ayam suwir, dan sayuran segar.` [PJS R 11] · `+` [PJS B 20]
- y≈375: `Rp 15.000` [PJS B 13] · `· 10 mnt` [PJS M 11]
- y≈421: `Nasi Ayam Geprek` [PJS B 15]
- y≈440: `Ayam goreng dengan sambal pedas khas.` [PJS R 11]
- y≈476: `Rp 12.000` [PJS B 13] · `· 5 mnt` [PJS M 11]
- y≈522: `Mie Goreng` [PJS B 15]
- y≈542: `Mie kuning dengan bumbu khas dan sayuran.` [PJS R 11]
- y≈577: `Rp 10.000` [PJS B 13] · `· 8 mnt` [PJS M 11]
- y≈630: `Mie Rebus` [PJS B 15]
- y≈652: `Mie kuah dengan telur dan sayuran.` [PJS R 11]
- y≈723: `Magelangan` [PJS B 15]
- y≈746: `Nasi goreng dan mie dalam satu porsi.` [PJS R 11]
- y≈766: `2` [PJS B 12]
- y≈824: `Capcay Sayur` [PJS B 15]
- y≈847: `Tumis aneka sayuran dengan saus gurih.` [PJS R 11]
- y≈879: `Rp 13.000` [PJS B 13]
- y≈932: `Es Teh Manis` [PJS B 15]
- y≈954: `Teh manis segar dan dingin.` [PJS R 11]
- y≈972: `Rp 5.000` [PJS B 13] · `· 3 mnt` [PJS M 11]

Interaksi: DRAG → Menu · Semua Kantin (NAVIGATE) ; ON_CLICK → Popup · Tambah ke keranjang (OVERLAY)

### 7.4 Menu · Kantin B

Posisi kanvas: (1308, 561) · 390×844 px · 59 node (0 hidden).
Warna dominan: `#FFFFFF`×12 · `#21242B`×11 · `#5E6673`×10 · `#D9470F`×5 · `#E03030`×1
Radius dominan: 16px×5 · 20px×4 · 12px×4
Gambar: 5 image fill (6d86a8a07f…×3, d82b42957d…×1, b3ce637b60…×1, f412020bdb…×1)

- y≈16: `‹` [PJS B 30]
- y≈66: `Kantin B` [PJS XB 24]
- y≈100: `★ 4.8  ·  Antrean 3 orang  ·  Estimasi 20 mnt` [PJS M 12]
- y≈281: `Aneka minuman` [PJS B 16] · `4 pilihan` [PJS M 12]
- y≈326: `Es Teh Manis` [PJS B 15]
- y≈339: `+` [PJS B 20]
- y≈350: `Teh manis segar dan dingin.` [PJS R 11]
- y≈368: `Rp 5.000` [PJS B 13] · `· 3 mnt` [PJS M 11]
- y≈426: `Es Jeruk` [PJS B 15]
- y≈450: `Perasan jeruk segar dengan es.` [PJS R 11]
- y≈468: `Rp 7.000` [PJS B 13] · `· 4 mnt` [PJS M 11]
- y≈526: `Es Kopi Susu` [PJS B 15]
- y≈550: `Kopi susu dingin yang lembut.` [PJS R 11]
- y≈568: `Rp 10.000` [PJS B 13] · `· 5 mnt` [PJS M 11]
- y≈626: `Es Cokelat` [PJS B 15]
- y≈650: `Susu cokelat dingin.` [PJS R 11]
- y≈668: `Rp 8.000` [PJS B 13]
- y≈766: `2` [PJS B 12]

Interaksi: ON_CLICK → Popup · Tambah ke keranjang (OVERLAY)

### 7.5 Menu · Kantin C

Posisi kanvas: (1739, 561) · 390×844 px · 67 node (0 hidden).
Warna dominan: `#21242B`×13 · `#FFFFFF`×12 · `#5E6673`×12 · `#D9470F`×5 · `#E03030`×2
Radius dominan: 16px×6 · 12px×6 · 20px×4
Gambar: 6 image fill (6d86a8a07f…×2, d8e6436561…×2, d82b42957d…×1, b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈66: `Kantin C` [PJS XB 24]
- y≈100: `★ Belum ada rating  ·  Antrean 5 orang` [PJS M 12]
- y≈281: `Bakso, mi ayam & soto` [PJS B 16] · `5 pilihan` [PJS M 12]
- y≈320: `Bakso Biasa` [PJS B 15]
- y≈343: `Bakso sapi dengan kuah gurih dan mie.` [PJS R 11] · `Habis` [PJS B 11]
- y≈375: `Rp 13.000` [PJS B 13] · `· 5 mnt` [PJS M 11]
- y≈421: `Bakso Jumbo` [PJS B 15]
- y≈440: `+` [PJS B 20] · `Bakso sapi ukuran jumbo dengan kuah gurih.` [PJS R 11]
- y≈476: `Rp 17.000` [PJS B 13] · `· 8 mnt` [PJS M 11]
- y≈522: `Mie Ayam Biasa` [PJS B 15]
- y≈542: `Mie dengan ayam berbumbu dan sawi.` [PJS R 11]
- y≈577: `Rp 12.000` [PJS B 13] · `· 7 mnt` [PJS M 11]
- y≈623: `Mie Ayam Jumbo` [PJS B 15]
- y≈642: `Mie ayam dan topping dalam porsi lebih besar.` [PJS R 11]
- y≈678: `Rp 16.000` [PJS B 13] · `· 9 mnt` [PJS M 11]
- y≈724: `Soto Ayam` [PJS B 15]
- y≈747: `Soto ayam dengan kuah gurih dan sayuran.` [PJS R 11]
- y≈766: `2` [PJS B 12]

Interaksi: ON_CLICK → Popup · Tambah ke keranjang (OVERLAY)

### 7.6 Menu · Kantin D

Posisi kanvas: (2179, 561) · 390×844 px · 67 node (0 hidden).
Warna dominan: `#21242B`×13 · `#FFFFFF`×12 · `#5E6673`×12 · `#D9470F`×6 · `#E03030`×1
Radius dominan: 16px×6 · 20px×5 · 12px×5
Gambar: 5 image fill (6d86a8a07f…×4, d82b42957d…×1, b3ce637b60…×1, 4edd81478c…×1)

- y≈16: `‹` [PJS B 30]
- y≈66: `Kantin D` [PJS XB 24]
- y≈100: `★ Belum ada rating  ·  Antrean 3 orang` [PJS M 12]
- y≈281: `Aneka camilan` [PJS B 16] · `5 pilihan` [PJS M 12]
- y≈320: `Risol` [PJS B 15]
- y≈343: `Risol berbalut tepung roti yang renyah.` [PJS R 11] · `+` [PJS B 20]
- y≈375: `Rp 5.000` [PJS B 13] · `· 4 mnt` [PJS M 11]
- y≈428: `Martabak Telur` [PJS B 15]
- y≈450: `Martabak gurih berisi telur.` [PJS R 11]
- y≈468: `Rp 12.000` [PJS B 13] · `· 8 mnt` [PJS M 11]
- y≈528: `Tahu Goreng` [PJS B 15]
- y≈550: `Tahu goreng dengan kulit garing.` [PJS R 11]
- y≈628: `Tempe Goreng` [PJS B 15]
- y≈650: `Irisan tempe goreng yang gurih.` [PJS R 11]
- y≈728: `Pisang Goreng` [PJS B 15]
- y≈750: `Pisang goreng renyah.` [PJS R 11]
- y≈768: `Rp 6.000` [PJS B 13] · `· 5 mnt` [PJS M 11] · `2` [PJS B 12]

Interaksi: ON_CLICK → Popup · Tambah ke keranjang (OVERLAY)

### 7.7 FINAL · 3 Keranjang & Pembayaran

Posisi kanvas: (2618, 561) · 390×844 px · 1736 node (97 hidden).
Warna dominan: `#21242B`×492 · `#FFFFFF`×332 · `#5E6673`×327 · `#D9470F`×84 · `#F5EDE3`×82 · `#FCEBDE`×80
Radius dominan: 12px×84 · 16px×84 · 18px×82 · 8px×80 · 14px×5
Gambar: 13 image fill (6d86a8a07f…×48, f412020bdb…×9, 002e04e7c0…×5, 4edd81478c…×4)

- y≈16: `‹` [PJS B 30]
- y≈64: `Keranjang Pesanan` [PJS XB 21]
- y≈114: `Kantin D` [PJS B 16] · `Kantin C` [PJS B 16] · `Kantin B` [PJS B 16] · `Kantin A` [PJS B 16] · `Antrean 3` [PJS M 11] · `Antrean 5` [PJS M 11]
- y≈150: `Tempe Goreng` [PJS B 14] · `Tahu Goreng` [PJS B 14] · `Martabak Telur` [PJS B 14] · `Risol` [PJS B 14] · `Mie Ayam Jumbo` [PJS B 14] · `Mie Ayam Biasa` [PJS B 14] · `Bakso Jumbo` [PJS B 14] · `Es Cokelat` [PJS B 14] · `Es Kopi Susu` [PJS B 14] · `Es Jeruk` [PJS B 14] · `Capcay Sayur` [PJS B 14] · `Magelangan` [PJS B 14] · `Mie Rebus` [PJS B 14] · `Mie Goreng` [PJS B 14] · `Nasi Goreng Spesial` [PJS B 14] · `Nasi Ayam Geprek` [PJS B 14]
- y≈168: `−  1  +` [PJS B 15] (h) · `−` [PJS B 15] · `0` [PJS B 15] · `1` [PJS B 15] · `+` [PJS B 15] · `Rp5.000` [PJS B 13] · `Rp12.000` [PJS B 13] · `Rp16.000` [PJS B 13] · `Rp17.000` [PJS B 13] · `Rp8.000` [PJS B 13] · `Rp10.000` [PJS B 13] · `Rp7.000` [PJS B 13] · `Rp13.000` [PJS B 13] · `Rp15.000` [PJS B 13]
- y≈192: `◷ Est: 4 mnt` [PJS M 11] · `◷ Est: 8 mnt` [PJS M 11] · `◷ Est: 9 mnt` [PJS M 11] · `◷ Est: 7 mnt` [PJS M 11] · `◷ Est: 5 mnt` [PJS M 11] · `◷ Est: 10 mnt` [PJS M 11]
- y≈226: `Catatan:` [PJS M 11] · `` [PJS M 11]
- y≈274: `Soto Ayam` [PJS B 14] · `Es Teh Manis` [PJS B 14]
- y≈310: `◷ Est: 3 mnt` [PJS M 11]
- y≈402: `Pisang Goreng` [PJS B 14]
- y≈420: `Rp6.000` [PJS B 13]
- y≈463: `Total` [PJS B 14] · `Rp17.000` [PJS XB 16] · `›` [PJS B 22] (h)
- y≈512: `Pembayaran` [PJS B 15]
- y≈541: `QRIS dipilih` [PJS R 12]
- y≈601: `Meja belum dipilih` [PJS B 13] · `Ubah ›` [PJS B 13]
- y≈710: `Checkout` [PJS B 16]
- y≈752: `Periksa pesanan sebelum melanjutkan pembayaran.` [PJS R 11]
- y≈810: `Beranda` [PJS M 11] · `Menu` [PJS M 11] · `Pesanan` [PJS M 11] · `Keranjang` [PJS B 11]

Interaksi: ON_CLICK → Keranjang · Pembayaran terbuka (OVERLAY) ; ON_CLICK → FINAL · 16 Scan QR Meja (NAVIGATE) ; ON_CLICK → Catatan pesanan (OVERLAY) ; ON_CLICK → Menu · Semua Kantin (NAVIGATE) ; ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → FINAL · 1 Beranda SUKAntin (NAVIGATE)

### 7.8 FINAL · 4 Pembayaran QRIS

Posisi kanvas: (3061, 561) · 390×844 px · 34 node (0 hidden).
Warna dominan: `#FFFFFF`×11 · `#D9470F`×8 · `#21242B`×7 · `#5E6673`×2 · `#FF0000`×1 · `#FEE9E7`×1
Radius dominan: 16px×4 · 14px×1
Gambar: 2 image fill (b3ce637b60…×1, 589d7b01f0…×1)

- y≈16: `‹` [PJS B 30]
- y≈64: `Pembayaran QRIS` [PJS XB 21]
- y≈114: `Total bayar` [PJS M 12]
- y≈128: `Simulasi: 10 detik` [PJS B 13] · `Rp17.000` [PJS XB 19]
- y≈392: `Scan QR di atas dengan aplikasi pembayaranmu` [PJS M 13]
- y≈435: `Buka aplikasi e-wallet / m-banking` [PJS M 15] · `1` [PJS B 13]
- y≈482: `2` [PJS B 13] · `Pilih Scan / QRIS` [PJS M 15]
- y≈528: `3` [PJS B 13] · `Arahkan kamera ke kode di atas` [PJS M 15]
- y≈574: `4` [PJS B 13] · `Konfirmasi pembayaran sesuai total di atas` [PJS M 15]
- y≈622: `Status: Menunggu pembayaran` [PJS B 14]
- y≈672: `Simulasi unduh QR` [PJS B 16]
- y≈736: `Batal` [PJS B 16]
- y≈798: `Simulasikan berhasil` [PJS B 13] · `Uji kendala` [PJS B 15]

Interaksi: ON_CLICK → Popup · QRIS kedaluwarsa (OVERLAY) ; ON_CLICK → QRIS · Pratinjau kode (OVERLAY) ; ON_CLICK → FINAL · 7 Popup Pembayaran Berhasil (OVERLAY) ; ON_CLICK → Pembayaran QRIS · Konfirmasi batal (NAVIGATE)

### 7.9 FINAL · 5 Pembayaran Transfer VA

Posisi kanvas: (3504, 561) · 390×844 px · 35 node (0 hidden).
Warna dominan: `#FFFFFF`×11 · `#21242B`×9 · `#D9470F`×7 · `#5E6673`×3 · `#FF0000`×1 · `#FEE9E7`×1
Radius dominan: 16px×3 · 14px×2 · 18px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈64: `Transfer Bank` [PJS XB 21]
- y≈114: `Total bayar` [PJS M 12]
- y≈132: `Rp17.000` [PJS XB 19]
- y≈196: `Nomor Virtual Account` [PJS M 12]
- y≈220: `8808 1234 5678 0017` [PJS XB 22]
- y≈266: `Simulasi salin` [PJS B 12] · `Bank SUKPay • a.n. SUKAntin` [PJS M 12]
- y≈332: `Cara pembayaran` [PJS B 16]
- y≈368: `1` [PJS B 13] · `Buka aplikasi m-banking / ATM` [PJS M 15]
- y≈420: `2` [PJS B 13] · `Pilih Transfer ke Virtual Account` [PJS M 15]
- y≈471: `Masukkan nomor VA di atas` [PJS M 15] · `3` [PJS B 13]
- y≈524: `4` [PJS B 13] · `Periksa nama & nominal, lalu konfirmasi` [PJS M 15]
- y≈575: `Status: Menunggu pembayaran` [PJS B 14]
- y≈636: `Batal` [PJS B 16]
- y≈705: `Simulasikan transfer berhasil` [PJS B 16]

Interaksi: ON_CLICK → Transfer VA · Lihat nomor (OVERLAY) ; ON_CLICK → FINAL · 7 Popup Pembayaran Berhasil (OVERLAY) ; ON_CLICK → Pembayaran Transfer VA · Konfirmasi batal (NAVIGATE)

### 7.10 FINAL · 6 Pembayaran Tunai

Posisi kanvas: (3948, 561) · 390×844 px · 74 node (7 hidden).
Warna dominan: `#D9470F`×13 · `#21242B`×10 · `#FFFFFF`×9 · `#5F6673`×8 · `#FFDCC6`×4 · `#1E8E3E`×3
Radius dominan: 10px×8 · 14px×4 · 8px×4 · 16px×2 · 13px×2
Gambar: 2 image fill (b9a6bdb82f…×1, b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈64: `Pembayaran Tunai` [PJS XB 21]
- y≈116: `Total` [PJS M 10] · `Sudah dibayar` [PJS M 10] · `Sisa tagihan` [PJS M 10]
- y≈131: `Rp17.000` [PJS XB 15] · `Rp0` [PJS XB 15]
- y≈186: `Kasir A` [PJS B 12] · `Kasir C` [PJS B 12] · `Kasir B` [PJS B 12] · `Kasir D` [PJS B 12]
- y≈243: `Tagihan aktif` [PJS M 10]
- y≈254: `Belum bayar` [PJS B 10] · `Lunas` [PJS B 10] · `Kantin A #6` [PJS B 17]
- y≈289: `Rp12.000` [PJS XB 18] · `Subtotal kantin ini` [PJS M 12]
- y≈478: `Barcode Bayar` [PJS M 11]
- y≈496: `Meja 10` [PJS B 13]
- y≈529: `Cara bayar` [PJS B 10]
- y≈548: `Datang ke kasir kantin tujuan` [PJS M 11] · `1` [PJS B 9]
- y≈570: `2` [PJS B 9] · `Tunjukkan barcode bayar di atas` [PJS M 11]
- y≈591: `3` [PJS B 9] · `Bayar tunai sesuai subtotal` [PJS M 11]
- y≈612: `4` [PJS B 9] · `Pesanan langsung diproses kantin` [PJS M 11]
- y≈660: `✓` [PJS B 22]
- y≈668: `Simulasikan pembayaran tunai` [PJS B 15]
- y≈704: `Tagihan sudah lunas` [PJS B 15]
- y≈722: `Batal` [PJS B 13]
- y≈731: `Barcode dinonaktifkan. Tidak ada tagihan tersisa di kantin ini.` [PJS M 12]

Interaksi: ON_CLICK → FINAL · 3 Keranjang & Pembayaran (NAVIGATE) ; ON_CLICK → Popup · Tunai · Kantin dibayar (OVERLAY)

### 7.11 FINAL · 13 Daftar Pesanan

Posisi kanvas: (4391, 561) · 390×844 px · 81 node (18 hidden).
Warna dominan: `#5F6673`×24 · `#D9470F`×13 · `#FFFFFF`×5 · `#21242B`×5 · `#FFE8D9`×4 · `#535962`×3
Radius dominan: 14px×8 · 16px×4
Gambar: 5 image fill (dd699de585…×1, c5d561695f…×1, da6669882e…×1, f6acc5c43d…×1)

- y≈64: `Pesanan Saya` [PJS XB 22]
- y≈123: `Kantin A #6` [PJS B 15] · `Diterima` [PJS B 10]
- y≈155: `Nasi Ayam Geprek · Rp12.000` [PJS M 12] · `Mie Goreng · Rp10.000` [PJS M 12] (h) · `Nasi Goreng Spesial · Rp15.000` [PJS M 12] (h)
- y≈173: `Es Teh Manis · Rp5.000` [PJS M 12] (h) · `Capcay Sayur · Rp13.000` [PJS M 12] (h) · `Magelangan · Rp15.000` [PJS M 12] (h) · `Mie Rebus · Rp10.000` [PJS M 12] (h) · `Subtotal` [PJS M 10]
- y≈186: `Lihat detail ›` [PJS B 12] · `Rp12.000` [PJS B 14]
- y≈256: `Kantin B #4` [PJS B 15] · `Diproses` [PJS B 10]
- y≈305: `Es Cokelat · Rp8.000` [PJS M 12] (h) · `Es Kopi Susu · Rp10.000` [PJS M 12] (h) · `Es Jeruk · Rp7.000` [PJS M 12] (h)
- y≈319: `Rp5.000` [PJS B 14]
- y≈388: `Kantin C #2` [PJS B 15] · `Siap` [PJS B 10]
- y≈420: `Soto Ayam · Rp12.000` [PJS M 12] · `Mie Ayam Jumbo · Rp16.000` [PJS M 12] (h) · `Mie Ayam Biasa · Rp12.000` [PJS M 12] (h) · `Bakso Jumbo · Rp17.000` [PJS M 12] (h)
- y≈538: `Kantin D #1` [PJS B 15]
- y≈570: `Pisang Goreng · Rp6.000` [PJS M 12] (h) · `Tempe Goreng · Rp5.000` [PJS M 12] (h) · `Tahu Goreng · Rp5.000` [PJS M 12] (h) · `Martabak Telur · Rp12.000` [PJS M 12] (h) · `Risol · Rp5.000` [PJS M 12] (h)
- y≈625: `Rp0` [PJS B 14]
- y≈810: `Beranda` [PJS M 11] · `Menu` [PJS M 11] · `pesanan` [PJS B 11] · `Keranjang` [PJS M 11]

Interaksi: ON_CLICK → Menu · Semua Kantin (NAVIGATE) ; ON_CLICK → FINAL · 1 Beranda SUKAntin (NAVIGATE)

### 7.12 FINAL · 8 Status Pesanan Diterima

Posisi kanvas: (4834, 561) · 390×844 px · 45 node (6 hidden).
Warna dominan: `#FFFFFF`×8 · `#21242B`×7 · `#4F5663`×7 · `#D9470F`×4 · `#E0D9CC`×4 · `#5F6673`×3
Radius dominan: 16px×4 · 2px×2 · 18px×1
Gambar: 2 image fill (86d724b71f…×1, b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈140: `SUKAntin` [PJS XB 20]
- y≈216: `Pesanan Diterima` [PJS XB 22]
- y≈292: `✓` [PJS B 18]
- y≈332: `Diterima` [PJS B 12] · `Diproses` [PJS B 12] · `Siap` [PJS B 12]
- y≈393: `No. Pesanan:` [PJS M 12]
- y≈413: `Kantin A #6` [PJS B 17]
- y≈439: `Nasi Ayam Geprek · Rp12.000` [PJS M 12] · `Mie Goreng · Rp10.000` [PJS M 12] (h) · `Nasi Goreng Spesial · Rp15.000` [PJS M 12] (h)
- y≈457: `Es Teh Manis · Rp5.000` [PJS M 12] (h) · `Capcay Sayur · Rp13.000` [PJS M 12] (h) · `Magelangan · Rp15.000` [PJS M 12] (h) · `Mie Rebus · Rp10.000` [PJS M 12] (h) · `Meja:` [PJS M 12]
- y≈477: `10` [PJS B 17] · `Metode: QRIS • Lunas` [PJS M 13]
- y≈531: `Batalkan Pesanan` [PJS B 14]
- y≈591: `Tutup` [PJS B 16]
- y≈655: `Simulasikan pesanan siap` [PJS B 16]

Interaksi: ON_CLICK → FINAL · Pesanan siap · Dinamis (NAVIGATE) ; ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → FINAL · 9 Popup Batalkan Pesanan (NAVIGATE)

### 7.13 FINAL · 8 Status Pesanan Diproses

Posisi kanvas: (5273, 561) · 390×844 px · 42 node (3 hidden).
Warna dominan: `#FFFFFF`×8 · `#21242B`×7 · `#D9470F`×6 · `#4F5663`×4 · `#5F6673`×3 · `#E0D9CC`×2
Radius dominan: 16px×4 · 2px×2 · 18px×1
Gambar: 2 image fill (86d724b71f…×1, b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈140: `SUKAntin` [PJS XB 20]
- y≈216: `Pesanan sedang diproses` [PJS XB 22]
- y≈292: `✓` [PJS B 18]
- y≈332: `Diterima` [PJS B 12] · `Diproses` [PJS B 12] · `Siap` [PJS B 12]
- y≈393: `No. Pesanan:` [PJS M 12]
- y≈413: `Kantin B #4` [PJS B 17]
- y≈439: `Es Teh Manis · Rp5.000` [PJS M 12]
- y≈457: `Es Cokelat · Rp8.000` [PJS M 12] (h) · `Es Kopi Susu · Rp10.000` [PJS M 12] (h) · `Es Jeruk · Rp7.000` [PJS M 12] (h) · `Meja:` [PJS M 12]
- y≈477: `10` [PJS B 17] · `Metode: QRIS • Lunas` [PJS M 13]
- y≈531: `Batalkan Pesanan` [PJS B 14]
- y≈591: `Tutup` [PJS B 16]
- y≈655: `Simulasikan pesanan siap` [PJS B 16]

Interaksi: ON_CLICK → FINAL · Pesanan siap · Dinamis (NAVIGATE) ; ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → Popup · Tidak bisa batalkan pesanan (OVERLAY)

### 7.14 FINAL · 11 Pembatalan Disetujui

Posisi kanvas: (5735, 561) · 390×844 px · 19 node (0 hidden).
Warna dominan: `#FFFFFF`×6 · `#21242B`×4 · `#5E6673`×3 · `#D9470F`×2 · `#2E9E45`×1 · `#FFE8D9`×1
Radius dominan: 16px×2 · 14px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈120: `✕` [PJS B 36]
- y≈204: `Pesanan dibatalkan` [PJS XB 25]
- y≈246: `Pembatalan pesanan disetujui kantin. Pengembalian dana mengikuti metode pembayaran asal.` [PJS M 13]
- y≈334: `Alasan pembatalan` [PJS M 12]
- y≈356: `Salah menu / salah jumlah pesanan` [PJS B 15]
- y≈392: `No. Pesanan` [PJS M 12]
- y≈414: `Kantin A #6 — Batal` [PJS B 15]
- y≈504: `Status pengembalian dana · Dalam proses` [PJS B 14]
- y≈586: `Kembali ke Beranda` [PJS B 16]
- y≈640: `Lihat pesanan lain` [PJS B 13]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → FINAL · 1 Beranda SUKAntin (NAVIGATE)

### 7.15 FINAL · 12 Selesai & Rating

Posisi kanvas: (6173, 561) · 390×844 px · 38 node (13 hidden).
Warna dominan: `#FFFFFF`×17 · `#F59E0A`×9 · `#21242B`×5 · `#5E6673`×3 · `#D9470F`×1 · `#D9D1C2`×1
Radius dominan: 16px×3 · 14px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈94: `✓` [PJS B 36]
- y≈170: `Pesanan telah diantar` [PJS XB 24]
- y≈222: `Kantin A #6` [PJS B 15]
- y≈246: `Nasi Ayam Geprek` [PJS M 12]
- y≈266: `★` [PJS B 30]
- y≈348: `Komentar` [PJS B 15] · `Kantin B` [PJS B 15] (h)
- y≈376: `Es Teh Manis` [PJS M 12] (h)
- y≈388: `Ulasan teks tidak tersedia di simulasi` [PJS R 12]
- y≈510: `Kirim Rating` [PJS B 16]
- y≈562: `Lewati` [PJS B 13]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → Popup · Rating terkirim (OVERLAY)

### 7.16 FINAL · 15 Keranjang Kosong

Posisi kanvas: (6610, 561) · 390×844 px · 26 node (0 hidden).
Warna dominan: `#21242B`×4 · `#FFFFFF`×3 · `#535962`×3 · `#D9470F`×2 · `#5E6673`×2 · `#FFE8DB`×1
Radius dominan: 14px×4 · 16px×2
Gambar: 6 image fill (cc574009fa…×1, d16e442c26…×1, da6669882e…×1, f6acc5c43d…×1)

- y≈16: `‹` [PJS B 30]
- y≈64: `Keranjang Pesanan` [PJS XB 21]
- y≈306: `Keranjangmu masih kosong` [PJS XB 22]
- y≈344: `Yuk, pilih menu favoritmu dari Kantin A atau Kantin B dan tambahkan ke keranjang.` [PJS M 13]
- y≈436: `Lihat Menu` [PJS B 16]
- y≈514: `Tips: cek antrean & estimasi` [PJS B 13]
- y≈538: `Kantin A ramai (5 antrean), Kantin B lebih cepat (3 antrean).` [PJS R 12]
- y≈810: `Beranda` [PJS M 11] · `Menu` [PJS M 11] · `Pesanan` [PJS M 11] · `Keranjang` [PJS B 11]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → Menu · Semua Kantin (NAVIGATE) ; ON_CLICK → FINAL · 1 Beranda SUKAntin (NAVIGATE)

### 7.17 FINAL · 16 Scan QR Meja

Posisi kanvas: (7048, 561) · 390×844 px · 20 node (0 hidden).
Warna dominan: `#21242B`×10 · `#D9470F`×3 · `#FFFFFF`×2 · `#5E6673`×2 · `#FFF0E5`×1 · `#2E9E45`×1
Radius dominan: 4px×8 · 16px×3 · 3px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈64: `Scan QR Meja` [PJS XB 21]
- y≈102: `Arahkan kamera ke QR code di mejamu` [PJS M 13]
- y≈490: `Menunggu pemindaian QR` [PJS B 16]
- y≈520: `Gunakan tombol simulasi di bawah untuk mencoba alurnya.` [PJS R 12]
- y≈582: `Simulasikan QR meja terbaca` [PJS B 15]
- y≈642: `Simulasikan QR tidak terbaca` [PJS B 13]
- y≈702: `Tutup` [PJS B 16]

Interaksi: ON_CLICK → Popup · QR meja tidak terbaca (OVERLAY) ; ON_CLICK → Popup · Konfirmasi meja (OVERLAY)

### 7.18 FINAL · 8 Status Pesanan Diproses · Kantin D #1

Posisi kanvas: (7460, 561) · 390×844 px · 43 node (5 hidden).
Warna dominan: `#FFFFFF`×8 · `#21242B`×7 · `#D9470F`×6 · `#4F5663`×5 · `#5F6673`×3 · `#E0D9CC`×2
Radius dominan: 16px×4 · 2px×2 · 18px×1
Gambar: 2 image fill (86d724b71f…×1, b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈140: `SUKAntin` [PJS XB 20]
- y≈216: `Pesanan sedang diproses` [PJS XB 22]
- y≈292: `✓` [PJS B 18]
- y≈332: `Diterima` [PJS B 12] · `Diproses` [PJS B 12] · `Siap` [PJS B 12]
- y≈393: `No. Pesanan:` [PJS M 12]
- y≈413: `Kantin D #1` [PJS B 17]
- y≈439: `Pisang Goreng · Rp6.000` [PJS M 12] (h) · `Tempe Goreng · Rp5.000` [PJS M 12] (h) · `Tahu Goreng · Rp5.000` [PJS M 12] (h) · `Martabak Telur · Rp12.000` [PJS M 12] (h) · `Risol · Rp5.000` [PJS M 12] (h)
- y≈461: `Meja:` [PJS M 12]
- y≈477: `10` [PJS B 17] · `Metode: QRIS • Lunas` [PJS M 13]
- y≈531: `Batalkan Pesanan` [PJS B 14]
- y≈591: `Tutup` [PJS B 16]
- y≈655: `Simulasikan pesanan siap` [PJS B 16]

Interaksi: ON_CLICK → FINAL · Pesanan siap · Dinamis (NAVIGATE) ; ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → Popup · Tidak bisa batalkan pesanan (OVERLAY)

### 7.19 FINAL · Pesanan siap · Dinamis

Posisi kanvas: (7870, 561) · 390×844 px · 101 node (21 hidden).
Warna dominan: `#4F5663`×20 · `#21242B`×17 · `#5F6673`×16 · `#FFFFFF`×13 · `#D9470F`×7 · `#AEAEB2`×1
Radius dominan: 16px×7 · 2px×2 · 14px×1 · 18px×1
Gambar: 2 image fill (86d724b71f…×1, b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈140: `SUKAntin` [PJS XB 20]
- y≈216: `Pesanan siap diantar` [PJS XB 22]
- y≈292: `✓` [PJS B 18]
- y≈332: `Diterima` [PJS B 12] · `Diproses` [PJS B 12] · `Siap` [PJS B 12]
- y≈393: `No. Pesanan:` [PJS M 12]
- y≈413: `Kantin A #6` [PJS B 17]
- y≈439: `Nasi Ayam Geprek · Rp12.000` [PJS M 12] · `Mie Goreng · Rp10.000` [PJS M 12] (h) · `Nasi Goreng Spesial · Rp15.000` [PJS M 12] (h)
- y≈457: `Es Teh Manis · Rp5.000` [PJS M 12] (h) · `Capcay Sayur · Rp13.000` [PJS M 12] (h) · `Magelangan · Rp15.000` [PJS M 12] (h) · `Mie Rebus · Rp10.000` [PJS M 12] (h) · `Rp12.000` [PJS B 13] · `Subtotal` [PJS M 12]
- y≈482: `Meja:` [PJS M 12]
- y≈498: `10` [PJS B 17] · `Metode: QRIS • Lunas` [PJS M 13]
- y≈532: `Rp5.000` [PJS B 13]
- y≈567: `Tunggu di Meja 10` [PJS B 15] · `Kantin B #4` [PJS B 17]
- y≈591: `Pesanan dari kantin ini akan diantar ke mejamu.` [PJS M 13] · `Kantin D #1` [PJS B 17] · `Kantin C #2` [PJS B 17]
- y≈619: `Pisang Goreng · Rp6.000` [PJS M 12] (h) · `Tempe Goreng · Rp5.000` [PJS M 12] (h) · `Tahu Goreng · Rp5.000` [PJS M 12] (h) · `Martabak Telur · Rp12.000` [PJS M 12] (h) · `Risol · Rp5.000` [PJS M 12] (h) · `Soto Ayam · Rp12.000` [PJS M 12] · `Mie Ayam Jumbo · Rp16.000` [PJS M 12] (h) · `Mie Ayam Biasa · Rp12.000` [PJS M 12] (h) · `Bakso Jumbo · Rp17.000` [PJS M 12] (h) · `Es Cokelat · Rp8.000` [PJS M 12] (h) · `Es Kopi Susu · Rp10.000` [PJS M 12] (h) · `Es Jeruk · Rp7.000` [PJS M 12] (h)
- y≈634: `Batalkan Pesanan` [PJS B 14] · `Rp0` [PJS B 13]
- y≈694: `Tutup` [PJS B 16]
- y≈758: `Simulasikan pesanan diantar` [PJS B 16]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → Popup · Tidak bisa batalkan pesanan (OVERLAY)

### 7.20 Keranjang · Pembayaran terbuka

Posisi kanvas: (8286, 561) · 390×844 px · 1757 node (101 hidden).
Warna dominan: `#21242B`×495 · `#FFFFFF`×338 · `#5E6673`×327 · `#D9470F`×87 · `#E8D6C7`×83 · `#F5EDE3`×82
Radius dominan: 12px×84 · 16px×83 · 18px×82 · 8px×80 · 14px×5
Gambar: 13 image fill (6d86a8a07f…×48, f412020bdb…×9, 002e04e7c0…×5, 4edd81478c…×4)

- y≈16: `‹` [PJS B 30]
- y≈64: `Keranjang Pesanan` [PJS XB 21]
- y≈114: `Kantin D` [PJS B 16] · `Kantin C` [PJS B 16] · `Kantin B` [PJS B 16] · `Kantin A` [PJS B 16] · `Antrean 3` [PJS M 11] · `Antrean 5` [PJS M 11]
- y≈150: `Tempe Goreng` [PJS B 14] · `Tahu Goreng` [PJS B 14] · `Martabak Telur` [PJS B 14] · `Risol` [PJS B 14] · `Mie Ayam Jumbo` [PJS B 14] · `Mie Ayam Biasa` [PJS B 14] · `Bakso Jumbo` [PJS B 14] · `Es Cokelat` [PJS B 14] · `Es Kopi Susu` [PJS B 14] · `Es Jeruk` [PJS B 14] · `Capcay Sayur` [PJS B 14] · `Magelangan` [PJS B 14] · `Mie Rebus` [PJS B 14] · `Mie Goreng` [PJS B 14] · `Nasi Goreng Spesial` [PJS B 14] · `Nasi Ayam Geprek` [PJS B 14]
- y≈168: `−  1  +` [PJS B 15] (h) · `−` [PJS B 15] · `0` [PJS B 15] · `1` [PJS B 15] · `+` [PJS B 15] · `Rp5.000` [PJS B 13] · `Rp12.000` [PJS B 13] · `Rp16.000` [PJS B 13] · `Rp17.000` [PJS B 13] · `Rp8.000` [PJS B 13] · `Rp10.000` [PJS B 13] · `Rp7.000` [PJS B 13] · `Rp13.000` [PJS B 13] · `Rp15.000` [PJS B 13]
- y≈192: `◷ Est: 4 mnt` [PJS M 11] · `◷ Est: 8 mnt` [PJS M 11] · `◷ Est: 9 mnt` [PJS M 11] · `◷ Est: 7 mnt` [PJS M 11] · `◷ Est: 5 mnt` [PJS M 11] · `◷ Est: 10 mnt` [PJS M 11]
- y≈226: `Catatan:` [PJS M 11] · `` [PJS M 11]
- y≈274: `Soto Ayam` [PJS B 14] · `Es Teh Manis` [PJS B 14]
- y≈310: `◷ Est: 3 mnt` [PJS M 11]
- y≈402: `Pisang Goreng` [PJS B 14]
- y≈420: `Rp6.000` [PJS B 13]
- y≈434: `Total` [PJS B 14] · `Rp17.000` [PJS XB 16] · `›` [PJS B 22] (h)
- y≈488: `Pembayaran` [PJS B 15]
- y≈512: `QRIS dipilih` [PJS R 12]
- y≈546: `QRIS` [PJS B 14]
- y≈601: `Tunai` [PJS B 14]
- y≈649: `Transfer` [PJS B 14]
- y≈710: `Checkout` [PJS B 16] · `Meja belum dipilih` [PJS B 13] · `Ubah ›` [PJS B 13]
- y≈752: `Periksa pesanan sebelum melanjutkan pembayaran.` [PJS R 11]
- y≈810: `Beranda` [PJS M 11] · `Menu` [PJS M 11] · `Pesanan` [PJS M 11] · `Keranjang` [PJS B 11]

Interaksi: ON_CLICK → FINAL · 16 Scan QR Meja (NAVIGATE) ; ON_CLICK → Catatan pesanan (OVERLAY) ; ON_CLICK → Menu · Semua Kantin (NAVIGATE) ; ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → FINAL · 1 Beranda SUKAntin (NAVIGATE)

### 7.21 FINAL · Rating Kantin B #4

Posisi kanvas: (8695, 561) · 390×844 px · 38 node (13 hidden).
Warna dominan: `#FFFFFF`×17 · `#F59E0A`×9 · `#21242B`×5 · `#5E6673`×3 · `#D9470F`×1 · `#D9D1C2`×1
Radius dominan: 16px×3 · 14px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈94: `✓` [PJS B 36]
- y≈170: `Pesanan telah diantar` [PJS XB 24]
- y≈222: `Kantin B #4` [PJS B 15] · `Kantin A` [PJS B 15] (h)
- y≈246: `Es Teh Manis` [PJS M 12] · `Nasi Ayam Geprek` [PJS M 12] (h)
- y≈266: `★` [PJS B 30]
- y≈348: `Komentar` [PJS B 15]
- y≈388: `Ulasan teks tidak tersedia di simulasi` [PJS R 12]
- y≈510: `Kirim Rating` [PJS B 16]
- y≈562: `Lewati` [PJS B 13]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE) ; ON_CLICK → Popup · Rating terkirim (OVERLAY)

### 7.22 FINAL · Rating Kantin C #2

Posisi kanvas: (9125, 561) · 390×844 px · 25 node (0 hidden).
Warna dominan: `#FFFFFF`×11 · `#87786B`×5 · `#21242B`×4 · `#5E6673`×2 · `#D9470F`×1 · `#2E9E45`×1
Radius dominan: 16px×2 · 14px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈94: `✓` [PJS B 36]
- y≈170: `Pesanan telah diantar` [PJS XB 24]
- y≈222: `Kantin C #2` [PJS B 15]
- y≈246: `Pilih 1–5 bintang` [PJS M 12]
- y≈266: `★` [PJS B 30]
- y≈348: `Komentar` [PJS B 15]
- y≈388: `Ulasan teks tidak tersedia di simulasi` [PJS R 12]
- y≈510: `Kirim Rating` [PJS B 16]
- y≈562: `Lewati` [PJS B 13]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE)

### 7.23 FINAL · Rating Kantin D #1

Posisi kanvas: (9555, 561) · 390×844 px · 25 node (0 hidden).
Warna dominan: `#FFFFFF`×11 · `#87786B`×5 · `#21242B`×4 · `#5E6673`×2 · `#D9470F`×1 · `#2E9E45`×1
Radius dominan: 16px×2 · 14px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈94: `✓` [PJS B 36]
- y≈170: `Pesanan telah diantar` [PJS XB 24]
- y≈222: `Kantin D #1` [PJS B 15]
- y≈246: `Pilih 1–5 bintang` [PJS M 12]
- y≈266: `★` [PJS B 30]
- y≈348: `Komentar` [PJS B 15]
- y≈388: `Ulasan teks tidak tersedia di simulasi` [PJS R 12]
- y≈510: `Kirim Rating` [PJS B 16]
- y≈562: `Lewati` [PJS B 13]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE)

### 7.24 Popup · Rating terkirim

Posisi kanvas: (9985, 561) · 390×844 px · 7 node (0 hidden).
Warna dominan: `#FFFFFF`×3 · `#2E9E45`×1 · `#D9470F`×1 · `#21242B`×1 · `#736B66`×1
Radius dominan: 16px×1 · 24px×1

- y≈279: `✓` [PJS B 34]
- y≈352: `Rating terkirim
Terima kasih!` [PJS XB 24]
- y≈452: `Kembali ke Pesanan` [PJS B 16]

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE)

### 7.25 Popup · Tambah ke keranjang

Posisi kanvas: (8, 1508) · 390×844 px · 34 node (0 hidden).
Warna dominan: `#20242C`×11 · `#FFFFFF`×6 · `#626773`×2 · `#EADBD0`×2 · `#D9470F`×1 · `#FFF6EF`×1
Radius dominan: 12px×8 · 10px×1 · 13px×1 · 2px×1

- y≈481: `Tambah pesanan` [PJS XB 21]
- y≈512: `Nasi Goreng Spesial` [PJS B 16]
- y≈537: `Kantin A · Rp15.000` [PJS M 13]
- y≈596: `−` [PJS B 20] · `+` [PJS B 20] · `Jumlah pesanan` [PJS B 14] · `1` [PJS B 15]
- y≈646: `Catatan (opsional)` [PJS B 14]
- y≈686: `Tanpa catatan` [PJS M 13]
- y≈734: `Pedas` [PJS B 11] · `Tidak pedas` [PJS B 11] · `Sambal dipisah` [PJS B 11]
- y≈789: `Batal` [PJS B 14] · `Tambah Keranjang` [PJS B 14]

Interaksi: ON_CLICK → Popup Tambah menu (SWAP)

### 7.26 Popup Tambah menu

Posisi kanvas: (454, 1508) · 390×844 px · 5 node (0 hidden).
Warna dominan: `#2E9E45`×1 · `#21242B`×1 · `#FFFFFF`×1 · `#736B66`×1
Radius dominan: 24px×1
Gambar: 1 image fill (cb9c98a354…×1)

- y≈24: `Pesanan Ditambahkan` [PJS XB 12]

### 7.27 Popup · Konfirmasi meja

Posisi kanvas: (900, 1508) · 390×844 px · 9 node (0 hidden).
Warna dominan: `#FFFFFF`×3 · `#D9470F`×2 · `#59525A`×1 · `#20232B`×1
Radius dominan: 16px×2 · 24px×1

- y≈332: `Konfirmasi meja` [PJS XB 24]
- y≈370: `Antar pesanan ke Meja 10?` [PJS M 14]
- y≈424: `Konfirmasi` [PJS B 15]
- y≈480: `Pindai ulang` [PJS B 15]

### 7.28 Popup · QR meja tidak terbaca

Posisi kanvas: (1346, 1508) · 390×844 px · 9 node (0 hidden).
Warna dominan: `#FFFFFF`×3 · `#D9470F`×2 · `#59525A`×1 · `#20232B`×1
Radius dominan: 16px×2 · 24px×1

- y≈330: `QR meja tidak terbaca` [PJS XB 24]
- y≈368: `Arahkan kamera ke seluruh kode QR.` [PJS M 14]
- y≈422: `Coba pindai lagi` [PJS B 15]
- y≈480: `Keluar dari scan` [PJS B 15]

### 7.29 QRIS · Pratinjau kode

Posisi kanvas: (1792, 1508) · 390×844 px · 7 node (0 hidden).
Warna dominan: `#FFFFFF`×3 · `#2E9E45`×1 · `#D9470F`×1 · `#21242B`×1 · `#736B66`×1
Radius dominan: 16px×1 · 24px×1

- y≈279: `✓` [PJS B 34]
- y≈352: `Simulasi unduhan QR
Kode tidak disimpan` [PJS XB 24]
- y≈452: `Tutup` [PJS B 16]

### 7.30 Transfer VA · Lihat nomor

Posisi kanvas: (2238, 1508) · 390×844 px · 6 node (0 hidden).
Warna dominan: `#FFFFFF`×2 · `#D9470F`×1 · `#5E6673`×1 · `#21242B`×1 · `#736B66`×1
Radius dominan: 16px×1 · 24px×1

- y≈350: `Nomor Virtual Account
Simulasi salin nomor` [PJS XB 24]
- y≈420: `8808 1234 5678 0017` [PJS M 13]
- y≈468: `Tutup` [PJS B 16]

### 7.31 Pembayaran QRIS · Konfirmasi batal

Posisi kanvas: (2684, 1508) · 390×844 px · 47 node (0 hidden).
Warna dominan: `#21242B`×12 · `#FFFFFF`×8 · `#D9470F`×6 · `#59616F`×3 · `#5E6673`×2 · `#25212A`×1
Radius dominan: 12px×3 · 16px×2 · 28px×1 · 24px×1 · 14px×1
Gambar: 2 image fill (b3ce637b60…×1, 589d7b01f0…×1)

- y≈16: `‹` [PJS B 30]
- y≈64: `Pembayaran QRIS` [PJS XB 21]
- y≈114: `Total bayar` [PJS M 12]
- y≈128: `Mode simulasi` [PJS B 13] · `Rp17.000` [PJS XB 19]
- y≈228: `Batalkan pembayaran?` [PJS XB 21]
- y≈264: `Pembayaran QRIS akan dibatalkan. Kamu bisa memilih metode pembayaran lagi dari keranjang.` [PJS M 14]
- y≈346: `Menu yang akan dibatalkan` [PJS B 13]
- y≈384: `Kantin A` [PJS M 12] · `Scan QR di atas dengan aplikasi pembayaranmu` [PJS M 13]
- y≈404: `Nasi Ayam Geprek · Rp12.000` [PJS B 14]
- y≈435: `Buka aplikasi e-wallet / m-banking` [PJS M 15] · `1` [PJS B 13]
- y≈444: `Kantin B` [PJS M 12]
- y≈462: `Es Teh Manis · Rp5.000` [PJS B 14]
- y≈482: `2` [PJS B 13] · `Pilih Scan / QRIS` [PJS M 15]
- y≈528: `3` [PJS B 13] · `Arahkan kamera ke kode di atas` [PJS M 15] · `Ya, batalkan pembayaran` [PJS B 14]
- y≈574: `4` [PJS B 13] · `Konfirmasi pembayaran sesuai total di atas` [PJS M 15]
- y≈582: `Lanjutkan pembayaran` [PJS B 14]
- y≈622: `Status: Menunggu pembayaran` [PJS B 14]
- y≈672: `Simulasi unduh QR` [PJS B 16]
- y≈736: `Batal` [PJS B 16]

Interaksi: ON_CLICK → FINAL · 4 Pembayaran QRIS (NAVIGATE) ; ON_CLICK → FINAL · 3 Keranjang & Pembayaran (NAVIGATE)

### 7.32 Pembayaran Transfer VA · Konfirmasi batal

Posisi kanvas: (3130, 1508) · 390×844 px · 50 node (0 hidden).
Warna dominan: `#21242B`×14 · `#FFFFFF`×9 · `#D9470F`×6 · `#59616F`×3 · `#5E6673`×3 · `#25212A`×1
Radius dominan: 12px×3 · 16px×2 · 14px×2 · 28px×1 · 24px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈64: `Transfer Bank` [PJS XB 21]
- y≈114: `Total bayar` [PJS M 12]
- y≈128: `Berlaku 23:41:05` [PJS B 13] · `Rp17.000` [PJS XB 19]
- y≈196: `Nomor Virtual Account` [PJS M 12]
- y≈220: `8808 1234 5678 0017` [PJS XB 22] · `Batalkan pembayaran?` [PJS XB 21]
- y≈260: `Pembayaran Transfer akan dibatalkan. Kamu bisa memilih metode pembayaran lagi dari keranjang.` [PJS M 14] · `Simulasi salin` [PJS B 12] · `Bank SUKPay • a.n. SUKAntin` [PJS M 12]
- y≈332: `Cara pembayaran` [PJS B 16]
- y≈344: `Menu yang akan dibatalkan` [PJS B 13]
- y≈368: `1` [PJS B 13] · `Buka aplikasi m-banking / ATM` [PJS M 15]
- y≈382: `Kantin A` [PJS M 12]
- y≈400: `Nasi Ayam Geprek · Rp12.000` [PJS B 14]
- y≈420: `2` [PJS B 13] · `Pilih Transfer ke Virtual Account` [PJS M 15]
- y≈440: `Kantin B` [PJS M 12]
- y≈460: `Es Teh Manis · Rp5.000` [PJS B 14]
- y≈471: `Masukkan nomor VA di atas` [PJS M 15] · `3` [PJS B 13]
- y≈524: `4` [PJS B 13] · `Periksa nama & nominal, lalu konfirmasi` [PJS M 15] · `Ya, batalkan pembayaran` [PJS B 14]
- y≈575: `Status: Menunggu pembayaran` [PJS B 14] · `Lanjutkan pembayaran` [PJS B 14]
- y≈636: `Batal` [PJS B 16]

Interaksi: ON_CLICK → FINAL · 5 Pembayaran Transfer VA (NAVIGATE) ; ON_CLICK → FINAL · 3 Keranjang & Pembayaran (NAVIGATE)

### 7.33 FINAL · 7 Popup Pembayaran Berhasil

Posisi kanvas: (3576, 1508) · 390×844 px · 40 node (31 hidden).
Warna dominan: `#FFFFFF`×11 · `#21242B`×10 · `#D9470F`×9 · `#5E6673`×4 · `#2E9E45`×1 · `#736B66`×1
Radius dominan: 16px×3 · 14px×2 · 24px×1 · 18px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈16: `‹` [PJS B 30] (h)
- y≈64: `Transfer Bank` [PJS XB 21] (h)
- y≈114: `Total bayar` [PJS M 12] (h)
- y≈128: `Berlaku 23:41:05` [PJS B 13] (h) · `Rp17.000` [PJS XB 19] (h)
- y≈196: `Nomor Virtual Account` [PJS M 12] (h)
- y≈220: `8808 1234 5678 0017` [PJS XB 22] (h)
- y≈266: `Salin Nomor` [PJS B 12] (h) · `Bank SUKPay • a.n. SUKAntin` [PJS M 12] (h)
- y≈281: `✓` [PJS B 34]
- y≈332: `Cara pembayaran` [PJS B 16] (h)
- y≈357: `Pembayaran berhasil` [PJS XB 24]
- y≈368: `1` [PJS B 13] (h) · `Buka aplikasi m-banking / ATM` [PJS M 15] (h)
- y≈393: `Pesananmu diteruskan ke kantin tujuan.` [PJS M 13]
- y≈420: `2` [PJS B 13] (h) · `Pilih Transfer ke Virtual Account` [PJS M 15] (h)
- y≈471: `Masukkan nomor VA di atas` [PJS M 15] (h) · `Tutup` [PJS B 16] · `3` [PJS B 13] (h)
- y≈524: `4` [PJS B 13] (h) · `Periksa nama & nominal, lalu konfirmasi` [PJS M 15] (h)
- y≈603: `Status: Menunggu pembayaran` [PJS B 14] (h)
- y≈672: `Saya Sudah Transfer` [PJS B 16] (h)
- y≈724: `Cek status pembayaran` [PJS M 12] (h)

Interaksi: ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE)

### 7.34 FINAL · 9 Popup Batalkan Pesanan

Posisi kanvas: (4022, 1508) · 390×844 px · 35 node (4 hidden).
Warna dominan: `#FFFFFF`×12 · `#21242B`×7 · `#D9470F`×5 · `#5E6673`×3 · `#E03030`×1 · `#F2EDE5`×1
Radius dominan: 12px×4 · 24px×1 · 18px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈220: `Batalkan pesanan?` [PJS XB 22]
- y≈254: `Silakan pilih alasan pembatalan:` [PJS M 13]
- y≈289: `Salah menu / salah jumlah pesanan` [PJS M 13]
- y≈329: `Waktu tunggu pesanan terlalu lama` [PJS M 13]
- y≈369: `Lainnya (tulis alasan di bawah)` [PJS M 13]
- y≈414: `Alasan lainnya` [PJS B 13]
- y≈452: `Tulis alasan pembatalan di sini...` [PJS R 12]
- y≈504: `0 / 200` [PJS R 10]
- y≈554: `Konfirmasi Pembatalan` [PJS B 12]
- y≈610: `Kembali` [PJS B 13]

Interaksi: ON_CLICK → FINAL · 10 Popup Menunggu Persetujuan (NAVIGATE)

### 7.35 FINAL · 10 Popup Menunggu Persetujuan

Posisi kanvas: (4468, 1508) · 390×844 px · 19 node (0 hidden).
Warna dominan: `#FFFFFF`×6 · `#21242B`×5 · `#D9470F`×4 · `#59525A`×1 · `#5E6673`×1 · `#736B66`×1
Radius dominan: 16px×3 · 3px×2 · 24px×1 · 18px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈16: `‹` [PJS B 30]
- y≈262: `Menunggu Persetujuan` [PJS XB 21]
- y≈432: `Permintaan pembatalanmu sedang menunggu persetujuan kantin.` [PJS M 13]
- y≈482: `Simulasikan keputusan kantin` [PJS B 12]
- y≈525: `Setujui pembatalan` [PJS B 14]
- y≈583: `Tolak pembatalan` [PJS B 14]
- y≈658: `Tutup` [PJS B 16]

Interaksi: ON_CLICK → FINAL · Pembatalan ditolak (NAVIGATE) ; ON_CLICK → FINAL · 11 Pembatalan Disetujui (NAVIGATE) ; ON_CLICK → FINAL · 13 Daftar Pesanan (NAVIGATE)

### 7.36 Popup · QRIS kedaluwarsa

Posisi kanvas: (4914, 1508) · 390×844 px · 15 node (0 hidden).
Warna dominan: `#D9470F`×5 · `#FFFFFF`×4 · `#20232B`×2 · `#FFF0E5`×1 · `#59525A`×1 · `#736B66`×1
Radius dominan: 16px×4 · 24px×1

- y≈228: `QRIS kedaluwarsa` [PJS XB 24]
- y≈293: `Pesanan belum dibayar` [PJS B 15]
- y≈320: `Kode QR ini sudah tidak berlaku. Buat kode baru untuk melanjutkan pembayaran.` [PJS M 14]
- y≈382: `Total bayar` [PJS M 13] · `Rp17.000` [PJS B 15]
- y≈452: `Buat QR baru` [PJS B 15]
- y≈520: `Ganti metode pembayaran` [PJS B 15]
- y≈586: `Uji pembayaran gagal` [PJS B 13]

Interaksi: ON_CLICK → FINAL · Pembayaran QRIS gagal (NAVIGATE) ; ON_CLICK → FINAL · 3 Keranjang & Pembayaran (NAVIGATE) ; ON_CLICK → FINAL · 4 Pembayaran QRIS (NAVIGATE)

### 7.37 Catatan pesanan

Posisi kanvas: (5360, 1508) · 390×844 px · 11 node (0 hidden).
Warna dominan: `#5E6673`×3 · `#FFFFFF`×2 · `#21242B`×2 · `#D9470F`×1 · `#FFF7F0`×1 · `#20242C`×1
Radius dominan: 12px×1 · 10px×1 · 2px×1

- y≈545: `Catatan pesanan` [PJS XB 21]
- y≈579: `Nasi Goreng Spesial · Kantin A` [PJS M 13]
- y≈615: `Catatan untuk kantin` [PJS B 15]
- y≈656: `` [PJS M 14]
- y≈738: `Opsional · Maks. 120 karakter` [PJS M 11]
- y≈785: `Tutup` [PJS B 15]

### 7.38 Popup · Tunai · Kantin dibayar

Posisi kanvas: (5806, 1508) · 390×844 px · 8 node (0 hidden).
Warna dominan: `#FFFFFF`×1 · `#8C827A`×1 · `#5F6673`×1 · `#21242B`×1 · `#D9470F`×1 · `#E7F5EC`×1
Radius dominan: 24px×1 · 28px×1

- y≈350: `✓` [PJS B 26]
- y≈405: `Pembayaran Tunai` [PJS B 11]
- y≈429: `Kantin A sudah dibayar` [PJS B 18]
- y≈462: `Lanjut ke Kasir B` [PJS M 13]
- y≈489: `Mengarahkan otomatis...` [PJS M 10]

### 7.39 Popup · Tidak bisa batalkan pesanan

Posisi kanvas: (6242, 1508) · 390×844 px · 11 node (0 hidden).
Warna dominan: `#FFFFFF`×3 · `#D9470F`×3 · `#5F6673`×1 · `#21242B`×1 · `#FDEBE0`×1 · `#000000`×1
Radius dominan: 24px×1 · 14px×1 · 28px×1

- y≈305: `!` [PJS B 30]
- y≈371: `PEMBATALAN TIDAK TERSEDIA` [PJS B 10]
- y≈395: `Pesanan tidak dapat dibatalkan` [PJS B 18]
- y≈428: `Pesanan sudah diproses atau siap diantar. Pembatalan hanya dapat dilakukan saat status pesanan masih Diterima.` [PJS M 13]
- y≈495: `Mengerti` [PJS B 14]

### 7.40 FINAL · Pencarian menu

Posisi kanvas: (0, 2567) · 390×844 px · 31 node (2 hidden).
Warna dominan: `#20232B`×8 · `#FFFFFF`×6 · `#59525A`×5 · `#D9470F`×4
Radius dominan: 14px×3 · 16px×2 · 10px×2 · 22px×1
Gambar: 3 image fill (f412020bdb…×1, 002e04e7c0…×1, b3ce637b60…×1)

- y≈16: `‹` [PJS B 28]
- y≈72: `Cari menu` [PJS XB 24]
- y≈135: `⌕` [PJS B 19] · `Cari menu makanan…` [PJS M 14]
- y≈192: `Pilih kata kunci untuk mencoba pencarian.` [PJS M 13]
- y≈239: `ayam` [PJS B 13] · `es teh` [PJS B 13] · `pizza` [PJS B 13]
- y≈286: `Menu populer` [PJS XB 17]
- y≈341: `Nasi Ayam Geprek` [PJS B 15]
- y≈355: `›` [PJS B 22] (h) · `Kantin A · 5 mnt` [PJS M 12]
- y≈381: `Rp 12.000` [PJS B 13]
- y≈447: `Es Teh Manis` [PJS B 15]
- y≈461: `Kantin B · 3 mnt` [PJS M 12]
- y≈487: `Rp 5.000` [PJS B 13]

Interaksi: ON_CLICK → Menu · Kantin B (NAVIGATE) ; ON_CLICK → Menu · Kantin A (NAVIGATE) ; ON_CLICK → FINAL · Pencarian · tidak ada hasil (NAVIGATE) ; ON_CLICK → FINAL · Hasil pencarian · es teh (NAVIGATE) ; ON_CLICK → FINAL · Hasil pencarian · ayam (NAVIGATE) ; ON_CLICK → FINAL · 1 Beranda SUKAntin (NAVIGATE)

### 7.41 FINAL · Hasil pencarian · ayam

Posisi kanvas: (438, 2567) · 390×844 px · 33 node (2 hidden).
Warna dominan: `#20232B`×8 · `#D9470F`×6 · `#FFFFFF`×5 · `#59525A`×4 · `#FBE4D6`×1 · `#FFF2E8`×1
Radius dominan: 14px×3 · 16px×2 · 10px×2 · 22px×1 · 9px×1
Gambar: 3 image fill (4c6588b114…×1, 002e04e7c0…×1, b3ce637b60…×1)

- y≈16: `‹` [PJS B 28]
- y≈72: `Cari menu` [PJS XB 24]
- y≈137: `⌕` [PJS B 19] · `ayam` [PJS B 14] · `×` [PJS B 18]
- y≈196: `Coba kata kunci lain` [PJS M 13]
- y≈243: `ayam` [PJS B 13] · `es teh` [PJS B 13] · `pizza` [PJS B 13]
- y≈290: `2 hasil untuk “ayam”` [PJS XB 17]
- y≈345: `Nasi Ayam Geprek` [PJS B 15]
- y≈359: `›` [PJS B 22] (h) · `Kantin A · 5 mnt` [PJS M 12]
- y≈385: `Rp 12.000` [PJS B 13]
- y≈451: `Soto Ayam` [PJS B 15]
- y≈465: `Kantin C · 8 mnt` [PJS M 12]

Interaksi: ON_CLICK → Menu · Kantin C (NAVIGATE) ; ON_CLICK → Menu · Kantin A (NAVIGATE) ; ON_CLICK → FINAL · Pencarian · tidak ada hasil (NAVIGATE) ; ON_CLICK → FINAL · Hasil pencarian · es teh (NAVIGATE) ; ON_CLICK → FINAL · Pencarian menu (NAVIGATE)

### 7.42 FINAL · Hasil pencarian · es teh

Posisi kanvas: (876, 2567) · 390×844 px · 33 node (2 hidden).
Warna dominan: `#20232B`×8 · `#D9470F`×6 · `#FFFFFF`×5 · `#59525A`×4 · `#FBE4D6`×1 · `#FFF2E8`×1
Radius dominan: 14px×3 · 16px×2 · 10px×2 · 22px×1 · 9px×1
Gambar: 2 image fill (f412020bdb…×2, b3ce637b60…×1)

- y≈16: `‹` [PJS B 28]
- y≈72: `Cari menu` [PJS XB 24]
- y≈137: `⌕` [PJS B 19] · `es teh` [PJS B 14] · `×` [PJS B 18]
- y≈196: `Coba kata kunci lain` [PJS M 13]
- y≈243: `ayam` [PJS B 13] · `es teh` [PJS B 13] · `pizza` [PJS B 13]
- y≈290: `2 hasil untuk “es teh”` [PJS XB 17]
- y≈345: `Es Teh Manis` [PJS B 15]
- y≈359: `›` [PJS B 22] (h) · `Kantin A · 3 mnt` [PJS M 12]
- y≈385: `Rp 5.000` [PJS B 13]
- y≈465: `Kantin B · 3 mnt` [PJS M 12]

Interaksi: ON_CLICK → Menu · Kantin B (NAVIGATE) ; ON_CLICK → Menu · Kantin A (NAVIGATE) ; ON_CLICK → FINAL · Pencarian · tidak ada hasil (NAVIGATE) ; ON_CLICK → FINAL · Hasil pencarian · ayam (NAVIGATE) ; ON_CLICK → FINAL · Pencarian menu (NAVIGATE)

### 7.43 FINAL · Pencarian · tidak ada hasil

Posisi kanvas: (1314, 2567) · 390×844 px · 23 node (0 hidden).
Warna dominan: `#20232B`×7 · `#FFFFFF`×5 · `#59525A`×3 · `#D9470F`×2 · `#FBE4D6`×1 · `#FFF2E8`×1
Radius dominan: 14px×4 · 16px×1 · 22px×1 · 9px×1
Gambar: 1 image fill (b3ce637b60…×1)

- y≈16: `‹` [PJS B 28]
- y≈72: `Cari menu` [PJS XB 24]
- y≈137: `⌕` [PJS B 19] · `pizza` [PJS B 14] · `×` [PJS B 18]
- y≈196: `Coba kata kunci lain` [PJS M 13]
- y≈243: `ayam` [PJS B 13] · `es teh` [PJS B 13] · `pizza` [PJS B 13]
- y≈311: `Menu tidak ditemukan` [PJS XB 18]
- y≈344: `Belum ada menu untuk “pizza”. Coba kata kunci lain atau lihat semua menu kantin.` [PJS M 14]
- y≈403: `Lihat semua menu` [PJS B 13]

Interaksi: ON_CLICK → Menu · Semua Kantin (NAVIGATE) ; ON_CLICK → FINAL · Hasil pencarian · es teh (NAVIGATE) ; ON_CLICK → FINAL · Hasil pencarian · ayam (NAVIGATE) ; ON_CLICK → FINAL · Pencarian menu (NAVIGATE)

### 7.44 FINAL · Pembayaran QRIS gagal

Posisi kanvas: (1752, 2567) · 390×844 px · 15 node (0 hidden).
Warna dominan: `#D9470F`×5 · `#FFFFFF`×3 · `#20232B`×2 · `#FFF0E5`×1 · `#59525A`×1
Radius dominan: 16px×4
Gambar: 1 image fill (b3ce637b60…×1)

- y≈90: `Pembayaran gagal` [PJS XB 24]
- y≈155: `Pesanan belum dibayar` [PJS B 15]
- y≈182: `Pembayaran belum berhasil. Jika saldo sudah terpotong, cek riwayat pembayaran sebelum mencoba lagi.` [PJS M 14]
- y≈244: `Total bayar` [PJS M 13] · `Rp17.000` [PJS B 15]
- y≈314: `Coba bayar lagi` [PJS B 15]
- y≈382: `Ganti metode pembayaran` [PJS B 15]
- y≈448: `Uji QR kedaluwarsa` [PJS B 13]

Interaksi: ON_CLICK → Popup · QRIS kedaluwarsa (OVERLAY) ; ON_CLICK → FINAL · 3 Keranjang & Pembayaran (NAVIGATE) ; ON_CLICK → FINAL · 4 Pembayaran QRIS (NAVIGATE)

### 7.45 FINAL · Pembatalan ditolak

Posisi kanvas: (2190, 2567) · 390×844 px · 8 node (0 hidden).
Warna dominan: `#D9470F`×2 · `#FFFFFF`×2 · `#59525A`×1 · `#20232B`×1
Radius dominan: 16px×2
Gambar: 1 image fill (b3ce637b60…×1)

- y≈90: `Pembatalan ditolak` [PJS XB 24]
- y≈155: `Pesanan masih aktif` [PJS B 15]
- y≈182: `Kantin sudah menyiapkan pesanan sehingga permintaan pembatalan tidak dapat disetujui. Kamu masih bisa memantau statusnya.` [PJS M 14]
- y≈288: `Lihat detail pesanan` [PJS B 14]

### 7.46 Tambah menu · Prototipe

Posisi kanvas: (900, 4101) · 112×62 px · 6 node (0 hidden).
Warna dominan: `#FFFFFF`×2 · `#FFE8DB`×1 · `#BB380A`×1
Radius dominan: 12px×2

- (tidak ada layer teks; layar ini murni visual/prototipe)

Interaksi: ON_CLICK → Status=Tambah (SWAP_STATE) ; ON_CLICK → Status=Dipilih (SWAP_STATE)
---

## 8. ALUR & INTERAKSI

### 8.1 Statistik prototipe

- **736 interaksi** total, tersebar di hampir semua layar.
- Event: **732 `ON_CLICK`**, 3 `AFTER_TIMEOUT`, 1 `DRAG`.
- Transisi: **163 OVERLAY**, **109 NAVIGATE**, 42 OVERLAY + dissolve, 11 `SWAP_STATE`, 1 `SMART_ANIMATE`, 1 `SWAP`.
- 735 node memiliki field `prototypeInteractions`; 1 node memiliki `overlayBackgroundInteraction`.
- Aksi tidak hanya pindah layar: banyak interaksi menjalankan **`SET_VARIABLE`** lebih dulu (menulis nama item, harga, jumlah, status kantin, dsb.), lalu navigasi/overlay. Contoh nyata: klik "+" pada Nasi Goreng Spesial menulis `A01`, `Nasi Goreng Spesial`, `Kantin A · Rp15.000`, harga `15.0`, jumlah `1`, lalu membuka popup tambah keranjang.
- **Konsekuensi implementasi:** keranjang, total, status pesanan, dan rating harus berupa state yang dapat diubah aksi klik, bukan layar statis. Prototipe ini adalah aplikasi dengan logika kondisional, bukan sekadar papan gambar.

### 8.2 Alur utama yang harus berjalan

1. **Masuk dari Beranda** (`FINAL · 1 Beranda SUKAntin`): pencarian, kartu kantin A–D, bottom nav (Menu / Pesanan / Scan QR meja / Kantin), banner "Menu Baru!".
2. **Jelajah menu:** Menu Semua Kantin → Menu Kantin A/B/C/D. Setiap kartu menu punya tombol "+"; item habis (mis. "Bakso Biasa" di Kantin C) menampilkan label "Habis" dan tidak bisa ditambah.
3. **Tambah ke keranjang:** "+" membuka overlay `Popup · Tambah ke keranjang` (nama item, kantin · harga, stepper jumlah − 1 +, catatan opsional dengan chip "Pedas / Tidak pedas / Sambal dipisah", tombol Batal / Tambah Keranjang). Varian `Popup Tambah menu` menampilkan konfirmasi singkat "Pesanan Ditambahkan".
4. **Keranjang:** `Keranjang · Pembayaran terbuka` dan `FINAL · 3 Keranjang & Pembayaran` menampilkan item per kantin (Kantin A, Kantin B) dengan stepper jumlah, estimasi per item, subtotal per kantin, total, dan tombol Checkout. Baris catatan tambahan bisa dibuka (`Catatan pesanan`, overlay dengan input maks. 120 karakter).
5. **Pembayaran** (pilih metode):
   - **QRIS** (`FINAL · 4 Pembayaran QRIS`): total bayar, kode QR, langkah 1–4 cara bayar, simulasi 10 detik. Cabang: `Popup · QRIS kedaluwarsa` (Buat QR baru / Ganti metode / Uji pembayaran gagal), `FINAL · Pembayaran QRIS gagal` (Coba bayar lagi / Ganti metode), `Pembayaran QRIS · Konfirmasi batal` (ya/tidak), `QRIS · Pratinjau kode` (overlay kode + unduh simulasi).
   - **Transfer VA** (`FINAL · 5 Pembayaran Transfer VA`): nomor VA `8808 1234 5678 0017`, "Simulasi salin", Bank SUKPay a.n. SUKAntin, hitung mundur "Berlaku 23:41:05", langkah pembayaran. Overlay `Transfer VA · Lihat nomor`; cabang konfirmasi batal.
   - **Tunai** (`FINAL · 6 Pembayaran Tunai`): total, sudah dibayar, sisa tagihan; pilihan Kasir A–D; "Tagihan aktif"; status per kantin Belum bayar / Lunas; subtotal per kantin; barcode bayar. Popup `Popup · Tunai · Kantin dibayar` ("Kantin A sudah dibayar", "Lanjut ke Kasir B", auto-redirect).
   - Setelah berhasil: `FINAL · 7 Popup Pembayaran Berhasil`.
6. **Status pesanan:** `FINAL · 8 Status Pesanan Diproses` / `Diterima` / `Diproses · Kantin D #1` / `Pesanan siap · Dinamis` dengan stepper **Diterima → Diproses → Siap**, nomor pesanan (`Kantin A #6`), daftar item + harga, meja, metode bayar, dan tombol batalkan.
7. **Daftar Pesanan** (`FINAL · 13 Daftar Pesanan`): riwayat pesanan aktif dengan status, item, dan total; pintu masuk ke detail.
8. **Pembatalan:**
   - `FINAL · 9 Popup Batalkan Pesanan`: pilih alasan (Salah menu / salah jumlah · Waktu tunggu terlalu lama · Lainnya + textarea).
   - `FINAL · 10 Popup Menunggu Persetujuan`: simulasi keputusan kantin (Setujui / Tolak).
   - `FINAL · 11 Pembatalan Disetujui` (alasan + no. pesanan + status "Batal").
   - `FINAL · Pembatalan ditolak` ("Pesanan masih aktif", Lihat detail).
   - `Popup · Tidak bisa batalkan pesanan` (pembatalan hanya saat status Diterima).
9. **Rating:** `FINAL · 12 Selesai & Rating` (pesanan telah diantar, per kantin bintang 1–5, komentar, Kirim Rating / Lewati), varian `Rating Kantin B #4`, `C #2`, `D #1`, lalu `Popup · Rating terkirim`.
10. **Scan QR meja:** `FINAL · 16 Scan QR Meja` (kamera simulasi) → `Popup · Konfirmasi meja` ("Antar pesanan ke Meja 10?", Konfirmasi / Pindai ulang) atau `Popup · QR meja tidak terbaca` (Coba pindai lagi / Keluar dari scan).
11. **Pencarian:** `FINAL · Pencarian menu` → hasil `ayam`, hasil `es teh`, atau `tidak ada hasil`, dengan chip kata kunci cepat.
12. **Keranjang kosong:** `FINAL · 15 Keranjang Kosong` → CTA "Lihat Menu" + tips antrean kantin.

### 8.3 Overlay (popup/sheet) yang bisa dibuka

`Popup · Tambah ke keranjang` · `Popup Tambah menu` · `Popup · Konfirmasi meja` · `Popup · QR meja tidak terbaca` · `QRIS · Pratinjau kode` · `Transfer VA · Lihat nomor` · `Catatan pesanan` · `Popup · QRIS kedaluwarsa` · `Popup · Tidak bisa batalkan pesanan` · `Popup · Tunai · Kantin dibayar` · `Popup · Rating terkirim` · `FINAL · 7 Popup Pembayaran Berhasil` · `FINAL · 10 Popup Menunggu Persetujuan`

Semua overlay memakai latar gelap transparan di atas layar asal, sheet membulat (radius 22–28 px) dari bawah.

### 8.4 Contoh edge prototipe terbanyak (sumber → tujuan, jumlah)

| Sumber | Tujuan | Jumlah |
|---|---|---|
| FINAL · 3 Keranjang & Pembayaran | Catatan pesanan | 80 |
| Keranjang · Pembayaran terbuka | Catatan pesanan | 80 |
| Menu · Semua Kantin | Tambah menu · Prototipe | 9 |
| Menu · Semua Kantin | Popup · Tambah ke keranjang | 9 |
| Menu · Kantin A | Popup · Tambah ke keranjang | 7 |
| Menu · Kantin D | Popup · Tambah ke keranjang | 5 |
| FINAL · 15 Keranjang Kosong | Menu · Semua Kantin | 4 |
| Menu · Kantin B / C | Popup · Tambah ke keranjang | 4 / 4 |
| Menu · Semua Kantin | Menu · Kantin C / D | 3 / 3 |
| FINAL · 1 Beranda SUKAntin | Menu · Semua Kantin / Daftar Pesanan / Kantin A | 2 / 2 / 2 |
| FINAL · 3 Keranjang & Pembayaran | Menu · Semua Kantin / Scan QR Meja | 2 / 2 |
| FINAL · 4 Pembayaran QRIS | Popup · QRIS kedaluwarsa / Konfirmasi batal | 2 / 2 |
| FINAL · 5 Pembayaran Transfer VA | Konfirmasi batal | 2 |
| Pembayaran Transfer VA · Konfirmasi batal | FINAL · 5 Pembayaran Transfer VA | 2 |
| FINAL · 6 Pembayaran Tunai | FINAL · 3 Keranjang & Pembayaran | 2 |
| FINAL · 8 Status Pesanan Diproses / Diterima | FINAL · 13 Daftar Pesanan | 2 / 2 |
| FINAL · 10 Popup Menunggu Persetujuan | FINAL · 13 Daftar Pesanan | 2 |

---

## 9. DATA MODEL & KONTEN

### 9.1 Tipe inti (TypeScript, sesuaikan dengan stack)

```ts
type KantinId = 'A' | 'B' | 'C' | 'D';

interface Kantin {
  id: KantinId;
  name: string;            // "Kantin A"
  category: string;        // "Nasi & mi"
  rating?: number;         // 5.0, 4.8, undefined = "Belum ada rating"
  queue: number;           // antrean orang
  estMinutes: number;      // estimasi
  badgeColor: string;      // A #D9470F, B #457845, dst.
}

interface MenuItem {
  id: string;              // "A01" ...
  kantinId: KantinId;
  name: string;
  description: string;
  price: number;           // rupiah
  prepMinutes: number;
  available: boolean;      // false -> label "Habis"
  image?: string;
}

interface CartLine {
  menuItemId: string;
  qty: number;
  note?: string;
}

type OrderStatus = 'DITERIMA' | 'DIPROSES' | 'SIAP' | 'SELESAI' | 'DIBATALKAN';
type PaymentMethod = 'QRIS' | 'TRANSFER_VA' | 'TUNAI';

interface Order {
  id: string;              // "Kantin A #6"
  kantinId: KantinId;
  lines: CartLine[];
  status: OrderStatus;
  payment: PaymentMethod;
  table?: number;          // 10
  subtotal: number;
  total: number;
}

interface Rating {
  orderId: string;
  kantinId: KantinId;
  stars: 1 | 2 | 3 | 4 | 5;
  comment?: string;
}
```

### 9.2 Kantin & menu contoh (diambil dari layar)

| Kantin | Kategori | Rating | Antrean | Menu (harga · estimasi) |
|---|---|---|---|---|
| A | Nasi & mi (7 pilihan) | ★ 5.0 | 5 | Nasi Goreng Spesial Rp15.000 · 10 mnt; Nasi Ayam Geprek Rp12.000 · 5 mnt; Mie Goreng Rp10.000 · 8 mnt; Mie Rebus Rp10.000; Magelangan Rp15.000; Capcay Sayur Rp13.000; Es Teh Manis Rp5.000 · 3 mnt |
| B | Aneka minuman (4 pilihan) | ★ 4.8 | 3 | Es Teh Manis Rp5.000 · 3 mnt; Es Jeruk Rp7.000 · 4 mnt; Es Kopi Susu Rp10.000 · 5 mnt; Es Cokelat Rp8.000 |
| C | Bakso, mi ayam & soto (5 pilihan) | Belum ada rating | 5 | Bakso Biasa Rp13.000 · 5 mnt (**Habis**); Bakso Jumbo Rp17.000 · 8 mnt; Mie Ayam Biasa Rp12.000 · 7 mnt; Mie Ayam Jumbo Rp16.000 · 9 mnt; Soto Ayam |
| D | Aneka camilan (5 pilihan) | Belum ada rating | 3 | Risol Rp5.000 · 4 mnt; Martabak Telur Rp12.000 · 8 mnt; Tahu Goreng Rp5.000; Tempe Goreng Rp5.000; Pisang Goreng Rp6.000 · 5 mnt |

Deskripsi menu yang tertulis di desain, contoh:
- Nasi Goreng Spesial: "Nasi goreng dengan telur, ayam suwir, dan sayuran segar."
- Nasi Ayam Geprek: "Ayam goreng dengan sambal pedas khas."
- Mie Goreng: "Mie kuning dengan bumbu khas dan sayuran."
- Mie Rebus: "Mie kuah dengan telur dan sayuran."
- Magelangan: "Nasi goreng dan mie dalam satu porsi."
- Capcay Sayur: "Tumis aneka sayuran dengan saus gurih."
- Es Teh Manis: "Teh manis segar dan dingin."
- Es Jeruk: "Perasan jeruk segar dengan es."
- Es Kopi Susu: "Kopi susu dingin yang lembut."
- Es Cokelat: "Susu cokelat dingin."
- Bakso Biasa: "Bakso sapi dengan kuah gurih dan mie."
- Bakso Jumbo: "Bakso sapi ukuran jumbo dengan kuah gurih."
- Mie Ayam Biasa: "Mie dengan ayam berbumbu dan sawi."
- Mie Ayam Jumbo: "Mie ayam dan topping dalam porsi lebih besar."
- Soto Ayam: "Soto ayam dengan kuah gurih dan sayuran."

### 9.3 Pesanan contoh di layar status

- **Kantin A #6:** Nasi Goreng Spesial Rp15.000 · Mie Goreng Rp10.000 · Nasi Ayam Geprek Rp12.000 · Mie Rebus Rp10.000 · Magelangan Rp15.000 · Capcay Sayur.
- **Kantin B #4:** Es Teh Manis Rp5.000 · Es Jeruk Rp7.000 · Es Kopi Susu Rp10.000 · Es Cokelat Rp8.000.
- **Kantin D #1:** Risol Rp5.000 · Martabak Telur Rp12.000 · Tahu Goreng Rp5.000 · Tempe Goreng Rp5.000 · Pisang Goreng Rp6.000.
- **Keranjang contoh:** Nasi Ayam Geprek Rp12.000 (Kantin A, est. 5 mnt) + Es Teh Manis Rp5.000 (Kantin B, est. 3 mnt) = **Total Rp17.000**.

### 9.4 Data pembayaran & meja

- Virtual Account: `8808 1234 5678 0017`, Bank SUKPay, a.n. SUKAntin.
- Hitung mundur contoh: `Berlaku 23:41:05`.
- QRIS: simulasi 10 detik; ada state kedaluwarsa dan gagal.
- Tunai: Kasir A–D, status per kantin "Belum bayar" / "Lunas".
- Meja contoh: **Meja 10** (dari scan QR meja).
- Alasan pembatalan: "Salah menu / salah jumlah pesanan", "Waktu tunggu pesanan terlalu lama", "Lainnya (tulis alasan di bawah)".

### 9.5 Gaya penulisan angka (WAJIB dipertahankan)

- Di kartu menu: `Rp 15.000` (ada spasi).
- Di detail pesanan/keranjang: `Rp15.000` (tanpa spasi).
- Persen/stars: `★ 5.0`, `★ 4.8`, `★ Belum ada rating`.

---

## 10. ASET GAMBAR

30 PNG tertanam (total ±6,2 MB). Jika tidak tersedia, ganti dengan placeholder dengan rasio sama.

| File (hash) | Ukuran | Peran |
|---|---|---|
| `b3ce637b60…` | 556×165 | Logo SUKAntin (wordmark + ikon atap) |
| `6d86a8a07f…` | 1280×960 | Sprite-sheet 4×3 foto makanan (dipakai berulang) |
| `587c4aa0de…` | 512×512 | Foto makanan |
| `e891a69801…` | 512×512 | Foto makanan |
| `1465c35f38…` | 512×512 | Foto makanan |
| `9cfce96971…` | 512×512 | Foto makanan |
| `5e5edc903f…` | 512×512 | Foto makanan |
| `ded71c7bbb…` | 384×256 | Foto makanan |
| `693de922c3…` | 384×256 | Foto makanan |
| `8c4434914c…` | 384×256 | Foto makanan |
| `0769f0cf62…` | 384×256 | Foto makanan |
| `8d9182867f…` | 320×256 | Foto makanan |
| `0bdc7ba3e0…` | 320×256 | Foto makanan |
| 16 file `462×462` | 462×462 | Kode QR, barcode, dan elemen pembayaran |
| `589d7b01f0…` | 444×444 | Elemen pembayaran |

Total **283 image fill** di seluruh desain, dengan satu gambar dipakai berkali-kali.

---

## 11. CATATAN IMPLEMENTASI & JEBAKAN

1. **Detail 100%**: semua edge 1 px, chip, badge, ikon panah `‹`, chevron `›`, dan ikon kaca pembesar `⌕` adalah layer nyata. Jangan menyederhanakan.
2. **Bahasa**: seluruh copy Indonesia. Pertahankan nada santai ("Yuk", "kamu", "Keranjangmu").
3. **Layar 390×844** dengan status bar dan home indicator iOS-style; bottom nav ±72 px.
4. **782 layer disembunyikan** di file sumber. Jangan tampilkan semuanya sekaligus: layer tersembunyi adalah varian state (mis. baris keranjang tambahan, state popup). Implementasikan sebagai conditional rendering.
5. **Dua frame keranjang sangat berat** (`Keranjang · Pembayaran terbuka` 1.757 node; `FINAL · 3 Keranjang & Pembayaran` 1.736 node) karena seluruh varian state ditumpuk. Turunkan menjadi satu komponen keranjang dengan state.
6. **Tidak ada gradient** dan hampir tidak ada shadow: kedalaman dibangun dari warna krem, border 1 px, dan radius.
7. **Konsistensi kartu:** radius 12–18 px, border `#EBE3DB`, latar putih atau krem.
8. **Aksen oranye** `#D9470F` hanya untuk elemen aktif/harga/tombol utama; jangan tersebar.
9. **Harga** adalah integer rupiah, format `id-ID` dengan titik ribuan.
10. **Interaksi berbasis variabel**: SET_VARIABLE harus dimodelkan (Context/Store), bukan hard-coded per layar.
11. **Font**: Plus Jakarta Sans; fallback `system-ui, sans-serif`. Inter hanya muncul di 4 teks.
12. **Teks y > 844** pada spesifikasi layar berasal dari varian state yang diposisikan di luar area tampak; perlakukan sebagai state alternatif.
13. **String duplikat** (harga yang sama pada beberapa item) hanya dicantumkan sekali per layar di Bagian 7.

### Kriteria selesai (acceptance checklist)

- [ ] 45 layar dapat dicapai dan kembali.
- [ ] Semua overlay di Bagian 8.3 bisa dibuka/tutup.
- [ ] Menambah item mengubah jumlah badge keranjang dan total.
- [ ] Tiga metode bayar memiliki state sukses, batal, gagal/kedaluwarsa.
- [ ] Status pesanan berubah Diterima → Diproses → Siap dan bisa dibatalkan hanya saat Diterima.
- [ ] Pembatalan punya alur setuju/tolak.
- [ ] Rating per kantin tersimpan dan memunculkan popup terkirim.
- [ ] Pencarian memfilter menu (hasil ayam, es teh, kosong).
- [ ] Scan QR meja bisa sukses (Meja 10) dan gagal.
- [ ] Tampilan identik pada viewport 390×844; teks tidak overflow.
- [ ] Tidak ada teks placeholder yang tertinggal.

---

## 12. CATATAN EKSTRAKSI (asal data)

Spesifikasi ini didekode langsung dari `SUKAntins.fig`: container ZIP berisi `canvas.fig` format fig-kiwi v110 (skema 680 definisi, data dokumen 3,18 MB setelah dekompresi zstd), 5.718 node, 726 blob biner, 464 variabel, dan 736 interaksi prototipe. Warna, ukuran font, radius, dan koordinat di Bagian 4 dan 7 dihitung dari nilai asli di file, bukan perkiraan visual.
