# Backend Cinta Laundry

API untuk pemesanan laundry online (Express, ES Modules).

## Kebutuhan

- Node.js 22.9 atau lebih baru

## Menjalankan

```bash
npm install
cp .env.example .env
npm run db:setup   # setelah DATABASE_URL diisi
npm run dev
```

Periksa `http://localhost:3000/health`.

## Tes

```bash
npm test
```

## Struktur

```
src/app.js       konfigurasi Express, CORS, penanganan error
src/server.js    menyalakan server
src/routes/      satu file per kelompok endpoint
src/orders/      aturan pesanan dan query SQL
src/db/          koneksi database
src/chat/        jawaban chat tiruan (belum memakai model AI)
db/schema.sql    struktur tabel
tests/           tes otomatis
docs/            kontrak API
```

## Alur kerja Git

Jangan push langsung ke `main`. Buat branch, buka pull request, minta satu orang
meninjau, baru merge.
