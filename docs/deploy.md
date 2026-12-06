# Deploy backend ke Render

Backend memakai **Render** (web service gratis) dan **Neon** (PostgreSQL). Frontend
punya panduan sendiri di README repo `frontend` (Netlify).

## Yang perlu diketahui dulu

- Web service gratis Render **tidur setelah 15 menit tanpa lalu lintas**. Permintaan
  pertama setelah itu menunggu sekitar satu menit sampai server menyala lagi. Frontend
  sudah memanggil `/health` saat dibuka agar server bangun lebih awal. Sebelum demo
  atau uji bersama PIC, buka `<alamat-backend>/health` satu sampai dua menit sebelumnya.
- Jangan memasang layanan ping otomatis untuk menahan server tetap menyala. Staf Render
  menyebut itu penyalahgunaan paket gratis. Jika perlu selalu menyala saat pekan demo,
  naikkan paketnya ke Starter (USD 7 per bulan) hanya untuk pekan itu.
- Penghitung rate limit ada di memori, jadi kembali nol saat server tidur atau restart.

## Urutan langkah

Ada saling bergantung: backend perlu alamat frontend (CORS), frontend perlu alamat
backend. Urutannya:

1. **Neon**: siapkan database dan ambil *connection string* (versi *pooled*).
2. **Admin**: buat akun admin untuk database itu (dari laptop).
3. **Render**: buat backend lewat Blueprint, isi `DATABASE_URL`, dan `FRONTEND_ORIGIN`
   sementara. Catat alamat backend.
4. **Netlify**: deploy frontend dengan `VITE_API_URL` = alamat backend. Catat alamat frontend.
5. **Render**: ganti `FRONTEND_ORIGIN` dengan alamat frontend. Render deploy ulang otomatis.
6. **Uji**: buka frontend, kirim satu pesanan, login admin, ubah statusnya.

### 1. Neon

Disarankan membuat *branch* terpisah bernama `production` agar data uji tidak
bercampur dengan data demo. Pilih region Singapura jika tersedia (paling dekat dengan
Render Singapore). Salin *connection string* dengan opsi **Pooled connection**. Isinya
berbentuk `postgresql://...-pooler...neon.tech/...?sslmode=require` dan berisi
kata sandi database, jadi perlakukan seperti kata sandi.

### 2. Akun admin

Di PowerShell, dari folder `backend`. Sandi ditulis lewat prompt agar tidak tersimpan
di riwayat perintah:

```powershell
$env:DATABASE_URL = Read-Host "Connection string production"
$env:ADMIN_USERNAME = "admin"
$env:ADMIN_PASSWORD = Read-Host "Sandi admin (8-72 karakter, disarankan 12+)"
npm run db:setup
npm run db:seed-admin
Remove-Item Env:DATABASE_URL, Env:ADMIN_USERNAME, Env:ADMIN_PASSWORD
```

Simpan sandi admin di pengelola sandi. Jangan kirim lewat grup.

### 3. Render

1. Masuk ke Render, pilih **New**, lalu **Blueprint**, hubungkan repo `be-numba-one/backend`.
2. Render membaca `render.yaml` dan menanyakan nilai untuk dua variabel:
   - `DATABASE_URL`: tempel *connection string* dari langkah 1.
   - `FRONTEND_ORIGIN`: untuk sementara isi `http://localhost:5173`.
3. `JWT_SECRET` dibuat acak oleh Render, tidak perlu diisi.
4. Tunggu build selesai. Buka `https://<nama-layanan>.onrender.com/health`. Hasil
   yang benar: `{"success":true,"data":{"status":"ok"}}`.

### 5. Setelah frontend punya alamat

Di dashboard Render, buka layanan, **Environment**, ubah `FRONTEND_ORIGIN` menjadi alamat
frontend persis: `https://nama-situs.netlify.app` (tanpa garis miring di akhir, memakai
`https`). Simpan. Render menerapkan ulang secara otomatis.

## Variabel environment

| Variabel | Diisi oleh | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | Anda, di dashboard | Connection string Neon (pooled). Rahasia. |
| `FRONTEND_ORIGIN` | Anda, di dashboard | Alamat frontend persis. Hanya satu alamat. |
| `JWT_SECRET` | Render (acak) | Mengganti nilainya mengeluarkan semua sesi admin. |
| `TRUST_PROXY` | `render.yaml` | `1` di balik proxy Render. |
| `NODE_VERSION` | `render.yaml` | `22`. |
| `ORDER_RATE_LIMIT_*`, `CHAT_RATE_LIMIT_*`, `LOGIN_RATE_LIMIT_*` | Opsional | Lihat `.env.example`. |

`AI_SERVICE_URL` belum dipakai; chat masih tiruan sampai layanan AI terpasang.

## Jika bermasalah

| Gejala | Penyebab umum |
| --- | --- |
| Build gagal di `db:setup` | `DATABASE_URL` salah atau tidak diisi. |
| Frontend: "Tidak bisa terhubung ke server" | Server baru bangun (tunggu satu menit), `VITE_API_URL` salah, atau `FRONTEND_ORIGIN` tidak sama persis dengan alamat frontend. |
| Login admin selalu gagal | Akun admin belum dibuat di database yang sama dengan `DATABASE_URL`. |
| `429` di login | Terlalu banyak percobaan gagal; tunggu 15 menit. |
| Semua orang tampak satu IP (rate limit cepat habis) | `TRUST_PROXY` bukan `1`. |
