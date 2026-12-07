# Backend Cinta Laundry

API untuk pemesanan laundry online (Express, ES Modules).

## Kebutuhan

- Node.js 22.9 atau lebih baru

## Menjalankan

```bash
npm install
cp .env.example .env
npm run db:setup                              # setelah DATABASE_URL dan JWT_SECRET diisi
npm run db:seed-admin -- admin <password-kuat> # membuat/memperbarui akun admin (bcrypt cost 12)
npm run dev
```

Skrip `db:seed-admin` bersifat idempoten dan juga bisa membaca kredensial dari environment variable `ADMIN_USERNAME` serta `ADMIN_PASSWORD`.

Secara bawaan `TRUST_PROXY=0` (nonaktif untuk pengembangan lokal tanpa proxy). Saat *deployment* di balik satu *reverse proxy*, setel `TRUST_PROXY=1` agar deteksi IP pada *rate limiter* tetap akurat.

Selain login admin, `POST /api/v1/orders` dan `POST /api/v1/chat` juga dibatasi per IP (bawaan 10 pesanan dan 30 pesan chat per 15 menit, atur lewat `ORDER_RATE_LIMIT_*` dan `CHAT_RATE_LIMIT_*`). Nama layanan pesanan harus ada di `src/orders/services.js`, dan *same day* ditolak pada hari Minggu.

Periksa `http://localhost:3000/health`.

Panduan deploy (Docker di VPS, atau Render) dan Neon ada di [docs/deploy.md](docs/deploy.md). `Dockerfile` ada di akar repo.

Jika `db/schema.sql` berubah setelah `git pull`, jalankan lagi `npm run db:setup`
sebelum menyalakan server.

## Tes

```bash
npm test
```

## Struktur

```
src/app.js       konfigurasi Express, CORS, penanganan error
src/server.js    menyalakan server
src/routes/      satu file per kelompok endpoint
src/auth/        hashing bcrypt, JWT, skema login (Zod), dan query akun admin
src/middleware/  middleware proteksi endpoint admin (JWT) dan rate limit (login, pesanan, chat)
src/orders/      skema pesanan (Zod), aturan jam same day, dan query SQL
src/validation/  jembatan Zod ke kontrak error API (`{ value }` atau `{ errors }`)
src/db/          koneksi database
src/chat/        klien layanan AI dengan cadangan jawaban tiruan, dan riwayat chat (`chat_logs`)
scripts/         skrip setup database dan seed akun admin
db/schema.sql    struktur tabel
tests/           tes otomatis
docs/            kontrak API
```

## Alur kerja Git

Jangan push langsung ke `main`. Buat branch, buka pull request, minta satu orang
meninjau, baru merge.
