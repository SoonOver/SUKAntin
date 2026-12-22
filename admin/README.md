# SUKAntin Admin

Dashboard operator untuk mengelola kantin, akun penjual, dan memantau pesanan SUKAntin. Aplikasi ini berjalan lokal di laptop operator dan bisa dipindah ke server.

## Konfigurasi

Salin `.env.example` menjadi `.env`, lalu isi:

| Variabel | Guna |
|---|---|
| `SUPABASE_URL` | URL proyek Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Kunci server (rahasia, jangan pernah masuk bundle klien) |
| `ADMIN_PASSWORD` | Kata sandi login dashboard |
| `SESSION_SECRET` | String acak panjang untuk menandatangani cookie |
| `HOST` | `127.0.0.1` (lokal) atau `0.0.0.0` (server) |
| `PORT` | Default `8787` |

`.env` sudah di-ignore git. Jangan menaruh kunci di file yang di-commit atau mengirimnya ke browser.

## Menjalankan

```bash
npm install
npm run dev        # http://127.0.0.1:8787
```

Build produksi:

```bash
npm run build
npm start
```

## Pindah ke server

1. Salin folder ini, isi `.env` di server.
2. Set `HOST=0.0.0.0`.
3. Pasang reverse proxy TLS (Caddy/Nginx) di depan port `8787`.
4. Pakai `ADMIN_PASSWORD` yang kuat dan `SESSION_SECRET` baru.

## Endpoint

`POST /api/login`, `POST /api/logout`, lalu `GET /api/admin/overview`, `GET/POST/PATCH /api/admin/kantin`, `GET/POST/PATCH /api/admin/akun`, `GET /api/admin/pesanan`, `GET /api/admin/pesanan/:id`.

## Test

Dari root repo: `npm test` (mencakup agregasi alur, validasi, auth, dan API admin).
