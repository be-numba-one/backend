# Deploy backend

Backend bisa dijalankan dengan dua cara. Keduanya memakai **Neon** (PostgreSQL) sebagai
database dan **Netlify** untuk frontend (panduannya ada di README repo `frontend`).

- **Docker di VPS**: lihat bagian [Deploy dengan Docker (VPS)](#deploy-dengan-docker-vps).
- **Render** (web service gratis): bagian-bagian di bawahnya.

Langkah Neon (bagian 1) dan akun admin (bagian 2) berlaku untuk keduanya.

## Yang perlu diketahui dulu (khusus Render)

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

Pakai dua *branch* agar data uji tidak bercampur dengan data demo: `production`
(*branch* bawaan Neon) untuk server yang di-*deploy*, dan `dev` (salinan dari
`production`) untuk pengembangan lokal. Isi `.env` lokal dengan *connection string*
`dev`, jangan `production`. Pilih region Singapura jika tersedia. Salin *connection
string* dengan opsi **Pooled connection**. Isinya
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
| `FRONTEND_ORIGIN` | Anda, di dashboard | Alamat frontend persis. Boleh beberapa, dipisah koma. |
| `JWT_SECRET` | Render (acak) | Mengganti nilainya mengeluarkan semua sesi admin. |
| `TRUST_PROXY` | `render.yaml` | `1` di balik proxy Render. |
| `NODE_VERSION` | `render.yaml` | `22`. |
| `ORDER_RATE_LIMIT_*`, `CHAT_RATE_LIMIT_*`, `LOGIN_RATE_LIMIT_*` | Opsional | Lihat `.env.example`. |

`AI_SERVICE_URL` dan `AI_SERVICE_API_KEY` mengaktifkan layanan AI (lihat tabel Docker di bawah); tanpa keduanya chat memakai jawaban tiruan.

## Deploy dengan Docker (VPS)

`Dockerfile` di akar repo membangun image Node 22 (alpine) yang berjalan sebagai
pengguna non-root di port 3000, dengan *healthcheck* ke `/health`. Image **tidak berisi
rahasia**: `.env` dikecualikan lewat `.dockerignore`, semua nilai diberikan saat
container dijalankan.

### Variabel lingkungan

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | ya | Connection string Neon (pooled). Rahasia. |
| `JWT_SECRET` | ya | Acak, minimal 32 karakter. Rahasia. Mengganti nilainya mengeluarkan semua sesi admin. |
| `FRONTEND_ORIGIN` | ya | Alamat frontend persis, misalnya `https://cinta-laundry.netlify.app`. Boleh beberapa, dipisah koma (misalnya domain utama dan cadangan). Hanya alamat yang terdaftar yang boleh membaca API dari peramban. |
| `TRUST_PROXY` | tidak | Bawaan image `1` (satu proxy di depan). Jika ada dua lapis (misalnya Cloudflare lalu Caddy), isi `2`. |
| `PORT` | tidak | Bawaan `3000`. |
| `RUN_DB_SETUP` | tidak | Bawaan `true`: tiap container start, `scripts/db-setup.js` membuat tabel jika belum ada (aman diulang). Isi `false` untuk melewatinya. Jika `DATABASE_URL` kosong atau salah, container berhenti dengan pesan jelas. |
| `AI_SERVICE_URL` | tidak | Alamat dasar layanan AI (tanpa `/chat`). Kosong = jawaban tiruan. |
| `AI_SERVICE_API_KEY` | jika AI aktif | Kunci layanan AI (header `X-API-Key`). Rahasia: lewat GitHub Secrets atau `--env-file`, bukan chat. Tanpa kunci, AI tidak dipanggil. |
| `AI_TIMEOUT_MS` | tidak | Batas tunggu jawaban AI, bawaan `15000`. Lewat batas ini dipakai jawaban tiruan. |
| `CHAT_LOG_MESSAGES` | tidak | Bawaan `true`. Isi `false` agar teks pesan pelanggan tidak disimpan di `chat_logs`. |
| `ORDER_RATE_LIMIT_*`, `CHAT_RATE_LIMIT_*`, `LOGIN_RATE_LIMIT_*` | tidak | Lihat `.env.example`. |

### Membangun dan menjalankan

```bash
docker build -t cinta-laundry-backend .

# Rahasia dibaca dari berkas di server (chmod 600), bukan dari repo.
docker run -d --name cinta-laundry-backend --restart unless-stopped \
  --env-file /opt/cinta-laundry/backend.env \
  -p 127.0.0.1:3000:3000 \
  cinta-laundry-backend
```

Isi berkas env berformat `KEY=nilai`, satu per baris, **tanpa tanda kutip** (Docker tidak
membuangnya, jadi tanda kutip ikut menjadi bagian nilai).

Port hanya dibuka ke `127.0.0.1`; yang menghadap internet adalah reverse proxy.
Cek: `docker ps` harus menampilkan `(healthy)`, dan `curl http://127.0.0.1:3000/health`
membalas `{"success":true,"data":{"status":"ok"}}`.

### HTTPS wajib

Frontend di Netlify memakai `https://`. Browser memblokir halaman HTTPS yang memanggil
API `http://` (*mixed content*), jadi backend harus punya alamat HTTPS sendiri
(domain atau subdomain, bukan IP polos). Contoh dengan Caddy, yang mengurus sertifikat
otomatis:

```
api.contoh.id {
    reverse_proxy 127.0.0.1:3000
}
```

Alamat itulah yang diisikan sebagai `VITE_API_URL` di frontend.

### Rahasia dan CI/CD

- Nilai `DATABASE_URL` dan `JWT_SECRET` dimasukkan sekali oleh pemilik repo ke
  **GitHub Secrets** (Settings, Secrets and variables, Actions), lalu workflow menulisnya
  ke berkas di server. Jangan kirim lewat chat atau grup, dan jangan di-*commit*.
- Siapa pun yang boleh mengubah workflow secara teknis bisa membaca rahasia itu. Karena
  itu pakai peran database khusus aplikasi di Neon, bukan peran pemilik.

### Akun admin

Akun admin hanya perlu dibuat sekali per database. Untuk database yang sudah punya admin
(misalnya `production`), lewati langkah ini. Jika perlu, sandi diketik lewat prompt
supaya tidak tersimpan di riwayat perintah:

```bash
docker exec -it cinta-laundry-backend sh -c \
  'printf "Sandi admin: "; stty -echo; read ADMIN_PASSWORD; stty echo; echo; \
   export ADMIN_USERNAME=admin ADMIN_PASSWORD; node scripts/seed-admin.js'
```

### Rilis baru

Tarik atau bangun image baru, hentikan dan hapus container lama, lalu jalankan lagi
dengan perintah yang sama. Tabel disiapkan otomatis saat start. Rate limit disimpan di
memori, jadi kembali nol setiap container dimulai ulang.

### server-337 (Quadlet rootless)

Deploy pertama dilakukan di server-337 (tailnet lab, tidak bisa dijangkau runner GitHub) memakai pola yang sama dengan AI service: image dibangun di server dari source hasil `rsync` (exclude `.env`, `node_modules`, `.git`), lalu unit Quadlet `deploy/cinta-laundry-backend.container` menjalankannya sebagai container rootless. Publish port hanya loopback dan IP Tailscale (`127.0.0.1:3123` dan `100.106.12.0:3123` ke port internal 3000). Berkas env server berada di `~/cinta-laundry-backend/.env` (`chmod 600`) dengan nilai produksi: `FRONTEND_ORIGIN=https://cinta.labpsiug.my.id`, `TRUST_PROXY=2` (Cloudflare Tunnel lalu Caddy), dan `AI_SERVICE_URL=http://100.106.12.0:3122` (AI service di host yang sama; AI chat terpasang dengan fallback ke jawaban tiruan bila AI gagal). Di depan container ada Caddy loopback `:4181` (hostname `backend-cinta.labpsiug.my.id`) dan Cloudflare Tunnel.

GitHub Actions (`.github/workflows/ci.yml`) menjalankan tes dan build image pada setiap push/PR, serta menerbitkan image ke GHCR saat `main` diperbarui. Deploy ke server-337 tetap manual dari server: `rsync` source, `podman build --format docker -t localhost/cinta-laundry-backend:latest .`, lalu `systemctl --user restart cinta-laundry-backend.service`. Untuk VPS publik, image GHCR dapat dipakai langsung dengan perintah Docker pada bagian sebelumnya.

## Jika bermasalah

| Gejala | Penyebab umum |
| --- | --- |
| Build gagal di `db:setup` | `DATABASE_URL` salah atau tidak diisi. |
| Frontend: "Tidak bisa terhubung ke server" | Server baru bangun (tunggu satu menit), `VITE_API_URL` salah, atau `FRONTEND_ORIGIN` tidak sama persis dengan alamat frontend. |
| Login admin selalu gagal | Akun admin belum dibuat di database yang sama dengan `DATABASE_URL`. |
| `429` di login | Terlalu banyak percobaan gagal; tunggu 15 menit. |
| Semua orang tampak satu IP (rate limit cepat habis) | `TRUST_PROXY` lebih kecil dari jumlah proxy di depan server (Render dan satu proxy: `1`). |
| Container langsung berhenti saat start (Docker) | `DATABASE_URL` kosong atau salah dan `RUN_DB_SETUP=true`; lihat `docker logs`. |
| Frontend gagal memanggil API, konsol browser menyebut *mixed content* atau CORS | Backend belum HTTPS, atau `FRONTEND_ORIGIN` tidak sama persis dengan alamat frontend. |
