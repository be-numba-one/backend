# Backend Cinta Laundry

API pemesanan laundry online untuk UMKM Cinta Laundry (Capstone Asah 2026, tim A26-CS199). Express 5 (ES Modules) dengan PostgreSQL (Neon).

Fitur utama: pesanan pelanggan dengan validasi skema (Zod) dan batas jam *same day* (Senin sampai Sabtu, 08.00 sampai 13.00 WIB), login admin (bcrypt dan JWT), ubah status pesanan, chat yang diteruskan ke layanan AI dengan cadangan jawaban tiruan, riwayat chat di database, pembatasan laju per IP, dan header keamanan. Kontrak API ada di [docs/api-contract.md](docs/api-contract.md). Model machine learning tidak ada di repo ini; model dan layanan AI ada di repo AI.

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

Tabel kasus uji (72 kasus) ada di [docs/kasus-uji.md](docs/kasus-uji.md). Uji end-to-end di peramban ada di repo frontend (folder `e2e`).

Variabel lingkungan dijelaskan di `.env.example` dan [docs/deploy.md](docs/deploy.md). Jangan commit `.env`.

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
docs/            kontrak API, panduan deploy, dan tabel kasus uji
```

## Penggunaan AI

Sesuai Aturan Penggunaan AI Asah, bagian yang dikerjakan dengan bantuan AI dijelaskan di sini.

- **Alat:** Claude (Anthropic) lewat Claude Code, dipakai oleh Daffa (Full-Stack).
- **Cakupan:** kerangka Express; endpoint pesanan dan penyimpanan PostgreSQL; aturan *same day*, validasi nama layanan, dan skema Zod; pembatasan laju pesanan dan chat; endpoint chat tiruan dan riwayat chat; Dockerfile dan panduan deploy; header keamanan dan CORS; tes otomatis; dokumentasi.
- **Cara kerja:** AI menyusun kode, tes, dan dokumentasi dari arahan anggota tim. Hasilnya dijalankan (tes otomatis dan uji di peramban), lalu di-merge hanya setelah disetujui anggota tim. Commit yang dibantu ditandai penulis "Claude" dan/atau trailer `Co-Authored-By: Claude` (15 dari 21 commit non-merge per 7 Desember 2026).
- **Bukan dari sesi Claude Code ini:** commit penulis lain di riwayat Git, yaitu `farenarchitect` (login admin dan pembatasan login) dan `ftdaily` (integrasi layanan AI, CI/CD, unit deploy). Penggunaan AI pada commit tersebut dijelaskan oleh penulisnya masing-masing.

## Alur kerja Git

Jangan push langsung ke `main`. Buat branch, buka pull request, minta satu orang
meninjau, baru merge.
