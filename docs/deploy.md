# Deploy backend

Backend berjalan sebagai container Docker di VPS, memakai **Neon** (PostgreSQL) sebagai
database. Frontend dilayani dari VPS yang sama (panduannya ada di README repo `frontend`).

Per 11 Desember 2026 produksi berada di VPS tim. Render, Netlify, dan server lama
(`server-337`, hostname `labpsiug.my.id`) tidak dipakai lagi.

## Produksi saat ini

| Bagian | Alamat / nilai |
| --- | --- |
| Frontend | `https://cinta.zuxler.my.id` |
| Backend | `https://backend-cinta.zuxler.my.id` (`/health` untuk cek) |
| Database | Neon, *branch* `production` |
| `FRONTEND_ORIGIN` | `https://cinta.zuxler.my.id`. Hanya alamat ini yang boleh membaca API dari peramban; asal lain ditolak CORS. |
| Proxy di depan | Cloudflare lalu Caddy (dua lapis), jadi `TRUST_PROXY` harus `2`. |
| Header keamanan | Backend mengirim sendiri (`default-src 'none'`, `nosniff`, `X-Frame-Options: DENY`, `no-store`). Frontend dipasang di Caddy, lihat README repo `frontend`. |

Rincian server (runtime container, jalur berkas, konfigurasi Caddy) dikelola oleh
pemegang server. Jangan menaruh nilai rahasia di repo ini.

## Urutan langkah (deploy dari nol)

Ada saling bergantung: backend perlu alamat frontend (CORS), frontend perlu alamat
backend. Urutannya:

1. **Neon**: siapkan database dan ambil *connection string* (versi *pooled*).
2. **Admin**: buat akun admin untuk database itu (dari laptop).
3. **Backend**: jalankan container (bagian Docker di bawah), isi `DATABASE_URL`,
   `JWT_SECRET`, dan `FRONTEND_ORIGIN`. Catat alamat backend.
4. **Frontend**: bangun dengan `VITE_API_URL` = alamat backend. Catat alamat frontend.
5. **Backend**: pastikan `FRONTEND_ORIGIN` sama persis dengan alamat frontend, lalu
   mulai ulang container.
6. **Uji**: buka frontend, kirim satu pesanan, login admin, ubah statusnya.

### 1. Neon

Pakai dua *branch* agar data uji tidak bercampur dengan data demo: `production`
(*branch* bawaan Neon) untuk server yang di-*deploy*, dan `dev` (salinan dari
`production`) untuk pengembangan lokal. Isi `.env` lokal dengan *connection string*
`dev`, jangan `production`. Pilih region Singapura jika tersedia. Salin *connection
string* dengan opsi **Pooled connection**. Isinya
berbentuk `postgresql://...-pooler...neon.tech/...?sslmode=require` dan berisi
kata sandi database, jadi perlakukan seperti kata sandi.

Tempel string apa adanya. Tanda `<` dan `>` pada contoh di dokumen mana pun hanya
penanda tempat isian, bukan bagian dari string. Tanpa tanda kutip.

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

Pesan sukses: `Akun admin "admin" siap digunakan (id: ...)`. Skrip ini idempoten.
Simpan sandi admin di pengelola sandi. Jangan kirim lewat grup.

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
| `FRONTEND_ORIGIN` | ya | Alamat frontend persis, misalnya `https://cinta.zuxler.my.id` (tanpa garis miring di akhir, memakai `https`). Boleh beberapa, dipisah koma tanpa spasi. Hanya alamat yang terdaftar yang boleh membaca API dari peramban. |
| `TRUST_PROXY` | tidak | Bawaan image `1` (satu proxy di depan). Jika ada dua lapis (Cloudflare lalu Caddy), isi `2`. |
| `PORT` | tidak | Bawaan `3000`. |
| `RUN_DB_SETUP` | tidak | Bawaan `true`: tiap container start, `scripts/db-setup.js` membuat tabel jika belum ada (aman diulang). Isi `false` untuk melewatinya. Jika `DATABASE_URL` kosong atau salah, container berhenti dengan pesan jelas. |
| `AI_SERVICE_URL` | tidak | Alamat dasar layanan AI (tanpa `/chat`). Kosong = jawaban tiruan. |
| `AI_SERVICE_API_KEY` | jika AI aktif | Kunci layanan AI (header `X-API-Key`). Rahasia: lewat GitHub Secrets atau `--env-file`, bukan chat. Tanpa kunci, AI tidak dipanggil. Kunci harus sama dengan yang dipasang di layanan AI. |
| `AI_TIMEOUT_MS` | tidak | Batas tunggu jawaban AI, bawaan `15000`. Lewat batas ini dipakai jawaban tiruan, jadi pelanggan menunggu selama itu bila AI tidak terjangkau. |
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

Isi berkas env berformat `KEY=nilai`, satu per baris, **tanpa tanda kutip dan tanpa
spasi di ujung baris** (Docker tidak membuang kutip, jadi kutip ikut menjadi bagian
nilai).

Port hanya dibuka ke `127.0.0.1`; yang menghadap internet adalah reverse proxy.
Cek: `docker ps` harus menampilkan `(healthy)`, dan `curl http://127.0.0.1:3000/health`
membalas `{"success":true,"data":{"status":"ok"}}`.

`/health` hanya membuktikan aplikasinya hidup, bukan databasenya. Untuk menguji koneksi
database dari luar, kirim login dengan kredensial palsu yang jelas: **401** berarti
database terhubung, **500** berarti tidak (biasanya `DATABASE_URL` salah atau sandinya
sudah diganti).

### HTTPS wajib

Frontend memakai `https://`. Browser memblokir halaman HTTPS yang memanggil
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
  ke berkas di server. Jangan kirim lewat chat atau grup, jangan di-*commit*, dan jangan
  muncul di tangkapan layar.
- Siapa pun yang boleh mengubah workflow secara teknis bisa membaca rahasia itu. Karena
  itu pakai peran database khusus aplikasi di Neon, bukan peran pemilik.
- Bila kata sandi database diganti di Neon, **perbarui `DATABASE_URL` di server lebih
  dulu** (atau buat peran baru, pindahkan server, uji, baru matikan yang lama). Server
  yang masih membawa sandi lama tetap menyala tetapi semua yang butuh database gagal
  dengan `500`.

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

GitHub Actions (`.github/workflows/ci.yml`) menjalankan tes dan build image pada setiap
push/PR, serta menerbitkan image ke GHCR saat `main` diperbarui. Untuk VPS publik, image
GHCR dapat dipakai langsung dengan perintah Docker di atas.

### Podman + Quadlet (opsional)

`deploy/cinta-laundry-backend.container` adalah unit Quadlet rootless contoh dari server
lama. Nilai `PublishPort` dan `EnvironmentFile` di dalamnya milik server itu (termasuk
alamat Tailscale), jadi sesuaikan sebelum dipakai di server lain.

## Jika bermasalah

| Gejala | Penyebab umum |
| --- | --- |
| Build gagal di `db:setup` | `DATABASE_URL` salah atau tidak diisi. |
| Frontend: "Tidak bisa terhubung ke server" | Server mati atau sedang dimulai ulang (proxy membalas halaman error, bukan JSON), `VITE_API_URL` salah, atau `FRONTEND_ORIGIN` tidak sama persis dengan alamat frontend. |
| Login atau pesanan membalas `500` padahal `/health` baik | Server tidak bisa memakai database: `DATABASE_URL` salah, memakai *branch* lain, atau sandi lama masih terpasang. Lihat log container. |
| Login admin selalu gagal (`401`) | Akun admin belum dibuat di database yang sama dengan `DATABASE_URL`. |
| `429` di login | Terlalu banyak percobaan gagal; tunggu 15 menit. |
| Semua orang tampak satu IP (rate limit cepat habis) | `TRUST_PROXY` lebih kecil dari jumlah proxy di depan server (Cloudflare lalu Caddy: `2`). |
| Chat selalu menjawab "asisten otomatis sedang tidak bisa menjawab" dan lambat | Layanan AI tidak terjangkau dari backend: periksa `AI_SERVICE_URL`, kunci `AI_SERVICE_API_KEY`, dan apakah container AI berjalan. |
| Container langsung berhenti saat start (Docker) | `DATABASE_URL` kosong atau salah dan `RUN_DB_SETUP=true`; lihat `docker logs`. |
| Frontend gagal memanggil API, konsol browser menyebut *mixed content* atau CORS | Backend belum HTTPS, atau `FRONTEND_ORIGIN` tidak sama persis dengan alamat frontend. |
