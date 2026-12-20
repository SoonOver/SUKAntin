# SUKAntin: Auth, RLS, dan Pesanan per Kantin

Tanggal: 2026-12-20
Status: disetujui arahnya oleh operator; dokumen ini adalah kontrak kerja.

## Tujuan

- Pembeli memesan tanpa akun yang terlihat: aplikasi membuat sesi anonim Supabase di belakang layar.
- Setiap pesanan punya kode + token agar status bisa dilihat tanpa login.
- Akun wajib hanya untuk penjual; penjual melihat pesanan kantinnya sendiri secara realtime.
- Pembuatan pesanan, harga, dan total divalidasi di server. Klien tidak boleh menulis `orders` langsung.
- Satu keranjang multi-kantin dipecah server menjadi satu pesanan per kantin.

## Non-goals (tahap ini)

- Regex/QRIS produksi penuh, notifikasi FCM, plugin scanner kamera.
- Refactor besar UI pembeli; ubah seperlunya saja.

## Model data (tambahan di `supabase/schema.sql`)

Pertahankan tabel lama; tambahkan bagian v2.

```sql
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'pembeli' check (role in ('pembeli','penjual')),
  display_name text,
  stall_id text references public.stalls(id),
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists buyer_id uuid references auth.users(id),
  add column if not exists stall_id text references public.stalls(id),
  add column if not exists group_id text,
  add column if not exists order_code text,
  add column if not exists access_token uuid not null default gen_random_uuid(),
  add column if not exists idempotency_key text,
  add column if not exists note text;

create unique index if not exists orders_order_code_idx on public.orders(order_code) where order_code is not null;
create unique index if not exists orders_idem_idx on public.orders(buyer_id, idempotency_key) where idempotency_key is not null;
create index if not exists orders_stall_created_idx on public.orders(stall_id, created_at desc);

create table if not exists public.order_events (
  id bigserial primary key,
  order_id text not null references public.orders(id) on delete cascade,
  actor uuid,
  actor_role text,
  action text not null,
  status text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events(order_id, created_at);
```

Kosakata status (mengikuti UI yang ada): `MENUNGGU_PERSETUJUAN`, `DITERIMA`, `DIPROSES`, `SIAP`, `SELESAI`, `DIBATALKAN`.
Payment status: `BELUM_LUNAS`, `LUNAS`, `DIKEMBALIKAN`. Metode: `QRIS`, `TRANSFER_VA`, `TUNAI`.

## RPC (security definer, `search_path = public`)

### `create_orders(p_items jsonb, p_table_number integer, p_payment_method text, p_idempotency_key text default null, p_note text default null) returns jsonb`
- Hanya `authenticated` (sesi anonim Supabase tetap role `authenticated`). Tolak jika `auth.uid()` null.
- `p_items`: `[{"menu_id":"...","qty":2,"note":"tanpa sambal"}]`. Validasi: 1..50 item, qty 1..20, menu ada dan `available`.
- Harga per baris diambil dari `menu_items.price`; total order = jumlah baris. Klien TIDAK mengirim harga.
- Group per `menu_items.stall`. Satu order per kantin: id `gen_random_uuid()::text`, `order_code` unik `SUKA-` + 5 karakter alfanumerik, `group_id` sama, `stall_id`, `stall_ids = [stall_id]`, `status = 'MENUNGGU_PERSETUJUAN'`, `history` diisi satu entri awal, `buyer_id = auth.uid()`.
- Idempotensi: jika `(buyer_id, idempotency_key)` sudah ada, kembalikan order yang sudah ada tanpa membuat baru.
- Return: `{"group_id":"...","orders":[{"id":"...","stall_id":"...","order_code":"...","access_token":"...","total":1234}]}`
- Rate limit: maksimal 5 kelompok pesanan per pembeli per menit (`TERLALU_BANYAK_PERMINTAAN`); replay idempoten tidak dihitung.
- Error message ber-kode: `KERANJANG_KOSONG`, `ITEM_TIDAK_ADA`, `STOK_HABIS`, `QTY_TIDAK_VALID`, `TERLALU_BANYAK_PERMINTAAN`.

### `get_order_status(p_code text, p_token uuid) returns jsonb`
- Grant ke `anon` dan `authenticated`. Cocokkan `order_code` + `access_token` (keduanya harus benar).
- Return order publik (id, order_code, stall_id, status, payment_method, payment_status, total, lines, table_number, note, created_at) + `events` (dari order_events). Null bila tidak cocok.

### `seller_update_order(p_order_id text, p_action text, p_reason text default null) returns jsonb`
- Pemanggil harus `profiles.role = 'penjual'` dan `profiles.stall_id = orders.stall_id`.
- Aksi transisi: `terima` MENUNGGU_PERSETUJUAN→DITERIMA, `proses` DITERIMA→DIPROSES, `siap` DIPROSES→SIAP, `selesai` SIAP→SELESAI, `tolak`/`batal` → DIBATALKAN (wajib alasan), `tunai_lunas` set `payment_status='LUNAS'`.
- `tolak`/`batal` ditolak bila `payment_status = 'LUNAS'` (`PESANAN_SUDAH_DIBAYAR`); `tunai_lunas` hanya untuk `payment_method = 'TUNAI'` (`BUKAN_PEMBAYARAN_TUNAI`).
- Setiap aksi menambah `order_events` dan entri `history`.

### `prepare_payment(p_order_id text, p_method text, p_gross_amount integer) returns jsonb`
- Hanya service role; dipanggil `midtrans-create`, bukan klien.
- Advisory lock per pesanan + index unik parsial `payments(order_id) where status='PENDING'`: satu baris payment PENDING aktif per pesanan, sehingga dua request bersamaan tidak membuat dua transaksi Midtrans.
- Mengembalikan baris payment yang ada (dengan `snap_token` bila sudah pernah dibuat) atau membuat baris baru. Retry memakai ulang transaksi yang sudah ada; menolak `SUDAH_LUNAS`/`PESANAN_DIBATALKAN`.

## RLS

Hapus policy terbuka: `orders_all`, `ratings_insert`, `payments_read`.

- `profiles`: select/update hanya baris sendiri (`user_id = auth.uid()`). Tidak ada insert dari klien (dibuat trigger `handle_new_user` saat signup, role default `pembeli`; penjual di-set operator).
- `orders`: select untuk pembeli pemilik (`buyer_id = auth.uid()`) atau penjual kantin terkait; tidak ada insert/update/delete policy (semua lewat RPC).
- `ratings`: select publik; insert hanya `authenticated` dan order miliknya.
- `payments`: select hanya untuk order milik pembeli/penjual terkait; tulis hanya service role.
- `stalls`/`menu_items`: select publik; penjual boleh update `menu_items` kantinnya sendiri.
- Tetap aktifkan realtime untuk `orders` dan `order_events` bila perlu.

## Edge functions (`supabase/functions/`)

- `midtrans-create`: body `{order_id, method, customer_name}`. Verifikasi JWT pemanggil (pemilik order), muat order dengan service role, hitung ulang `gross_amount` dari baris order (bukan dari klien), tolak jika `DIBATALKAN`/`LUNAS`. Simpan/refresh baris `payments` (gross_amount = total order), panggil Midtrans Snap, simpan `snap_token`/`redirect_url`, return `{token, redirect_url, gross_amount}`.
- `midtrans-webhook`: verifikasi `signature_key`, cari payment, pastikan `gross_amount` webhook == payment.gross_amount, update payment + `orders.payment_status` secara eksplisit, catat `order_events`. Idempoten: event Midtrans berulang tidak menggandakan efek. Bila update DB gagal, kembalikan non-200 agar Midtrans retry.

## Klien pembeli (`src/`)

- `backend.js`: `ensureSession()` (getSession → signInAnonymously bila kosong), `createOrders(cart)`, `getOrderStatus(code, token)`, `startMidtransPayment` tanpa `grossAmount`, `fetchOrders` (RLS otomatis hanya milik sendiri), `subscribeOrders`. Simpan struk `{code, token}` per order di localStorage.
- `main.jsx`: panggil `ensureSession()` sebelum operasi backend; `saveOrder` diganti `createOrders`; tampilkan kode pesanan di kartu/riwayat dan halaman cek status via `?order=KODE&token=...`. `deleteAllOrders` dihapus/tidak dipakai.
- QRIS/VA diblokir untuk keranjang lintas kantin (Midtrans dipanggil per pesanan); tombol "sudah bayar" lokal hanya tampil pada mode demo (`configured:false`), status LUNAS digital hanya dari webhook/realtime.

## Klien penjual (`penjual/`)

- `backend.js`: `signInSeller(email, password)`, `signOutSeller()`, `loadSellerProfile()`, `fetchStallOrders()`, `subscribeStallOrders(stallId, cb)`, `sellerUpdateOrder(id, action, reason)`, `fetchPayment`.
- `main.jsx`: aplikasi penjual yang benar-benar terpisah dari pembeli: layar login → dashboard realtime (pesanan masuk, tombol terima/tolak/proses/siap/selesai/batal, konfirmasi tunai, ringkasan laporan hari ini). Gaya visual mengikuti `style.css` yang ada.

## Pembagian kerja subagent

1. `backend-supabase`: `supabase/schema.sql` + `supabase/functions/*` (kontrak di atas).
2. `buyer-client`: `src/backend.js` + `src/main.jsx`.
3. `seller-client`: `penjual/src/backend.js` + `penjual/src/main.jsx` (+ `penjual/src/style.css`).

Masing-masing wajib membaca dokumen ini dan tidak menyentuh folder di luar tugasnya.
