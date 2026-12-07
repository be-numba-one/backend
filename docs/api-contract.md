# Kontrak API (DRAF)

Status: **usulan, belum disepakati tim.** Dokumen ini satu-satunya acuan untuk
`frontend`, `backend`, dan layanan AI. Ubah dokumen ini dulu sebelum mengubah kode.

## Bentuk respons

Sukses:

```json
{ "success": true, "data": {} }
```

Gagal:

```json
{ "success": false, "error": { "code": "KODE", "message": "Pesan untuk pengguna." } }
```

## Daftar endpoint

| Method | Path | Akses | Status |
|---|---|---|---|
| GET | `/health` | publik | sudah ada |
| POST | `/api/v1/auth/login` | publik | sudah ada |
| POST | `/api/v1/orders` | publik | sudah ada |
| GET | `/api/v1/orders` | admin | sudah ada |
| PATCH | `/api/v1/orders/:id/status` | admin | sudah ada |
| POST | `/api/v1/chat` | publik | sudah ada (AI jika dikonfigurasi, jika tidak tiruan) |

## Autentikasi Admin

`POST /api/v1/auth/login`

```json
{
  "username": "admin",
  "password": "password-admin"
}
```

Balasan sukses `200`:

```json
{
  "success": true,
  "data": {
    "token": "<jwt>"
  }
}
```

- Token JWT berlaku `24h` dengan payload minimal (`sub`, `username`, `role: "admin"`).
- Kegagalan login:
  - `400 VALIDATION_ERROR` jika `username` atau `password` kosong atau tidak bertipe teks (rincian di `error.fields`).
  - `401 INVALID_CREDENTIALS` jika `username` tidak ditemukan atau `password` salah.
  - `429 TOO_MANY_REQUESTS` (`429 Too Many Requests`) jika jumlah percobaan login melampaui batas yang diizinkan.
  - `503 DATABASE_UNAVAILABLE` jika database belum tersambung, atau `503 ADMIN_DISABLED` jika `JWT_SECRET` belum dikonfigurasi atau kurang dari 32 karakter.
- Pembatasan percobaan login (*rate limit*):
  - Maksimal **5 percobaan gagal** per **15 menit** (`900.000 ms`) untuk setiap alamat IP klien (`skipSuccessfulRequests: true`, sehingga login yang berhasil `200` tidak menghabiskan kuota percobaan). Nilai dapat disesuaikan melalui variabel environment opsional `LOGIN_RATE_LIMIT_MAX` dan `LOGIN_RATE_LIMIT_WINDOW_MS` (maksimal `2147483647` ms; nilai di luar batas dikembalikan ke bawaan `900000` ms).
  - Deteksi IP mengikuti variabel environment `TRUST_PROXY` (bawaan `0` saat dijalankan lokal sehingga header `X-Forwarded-For` diabaikan; setel `TRUST_PROXY=1` di produksi ketika berada di balik satu *reverse proxy*).
  - Setiap respons menyertakan header standar `RateLimit-*` (`RateLimit-Policy`, `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`) tanpa header lawas `X-RateLimit-*`. Saat batas terlampaui, server juga mengirim header `Retry-After` (dalam detik) dengan balasan `429 Too Many Requests`:

```json
{
  "success": false,
  "error": {
    "code": "TOO_MANY_REQUESTS",
    "message": "Terlalu banyak percobaan login. Silakan coba lagi beberapa saat lagi."
  }
}
```

- Pengamanan endpoint admin: semua endpoint berakses `admin` wajib mengirim header `Authorization: Bearer <token>` berisi JWT dari endpoint login ini (menggantikan `ADMIN_TOKEN` sementara). Jika header kosong, tidak valid, atau kedaluwarsa, server membalas `401 UNAUTHORIZED`.

## Pesanan

`POST /api/v1/orders` (nama field masih usulan)

```json
{
  "customerName": "Budi",
  "phone": "08xxxxxxxxxx",
  "address": "Alamat jemput",
  "service": "Cuci setrika kiloan 3 hari",
  "sameDay": true,
  "notes": "Pagar hitam, tolong pisahkan baju putih"
}
```

`notes` opsional, teks maksimal 500 karakter; jika tidak dikirim disimpan sebagai
teks kosong.

Balasan sukses `201`, `data` berisi isian di atas ditambah `id`, `status`, dan
`createdAt`. Kegagalan: `400 VALIDATION_ERROR` (rincian di `error.fields`),
`422 SAME_DAY_CLOSED`, `429 TOO_MANY_REQUESTS`, `503 DATABASE_UNAVAILABLE`.

Endpoint admin (`GET /api/v1/orders` dan `PATCH /api/v1/orders/:id/status`)
memakai header `Authorization: Bearer <token>` dengan JWT dari
`POST /api/v1/auth/login` (menggantikan `ADMIN_TOKEN` sementara). Permintaan
tanpa token, dengan token tidak valid, atau token kedaluwarsa dibalas
`401 UNAUTHORIZED`.

Aturan:

- `service` harus persis salah satu nama layanan di `src/orders/services.js`
  (sama dengan daftar di frontend). Nama lain dibalas `400 VALIDATION_ERROR`
  dengan `error.fields.service`. Spasi di awal dan akhir dibuang lebih dulu.
- Layanan `Cuci setrika kiloan same day` otomatis dianggap *same day*, walau
  `sameDay` tidak dikirim.
- *Same day* hanya diterima **Senin sampai Sabtu**, pukul 08.00 sampai 13.00 WIB
  (Minggu libur), diperiksa di server memakai jam server, bukan jam perangkat
  pelanggan. Tanggal merah belum diatur. Pesanan biasa (bukan *same day*) tetap
  diterima setiap hari.
- Pembatasan: bawaan **10 permintaan `POST` per 15 menit** untuk tiap alamat IP.
  Semua permintaan dihitung, termasuk yang gagal validasi. Melewati batas dibalas
  `429 TOO_MANY_REQUESTS` beserta header `Retry-After`. Diatur dengan
  `ORDER_RATE_LIMIT_MAX` dan `ORDER_RATE_LIMIT_WINDOW_MS`. Penghitung disimpan di
  memori server, jadi kembali nol saat server menyala ulang.
- Status pesanan: `dijemput`, `diproses`, `selesai`.

Harga mengacu pada `knowledge_base/kb.json` di repository `data-science`; server
tidak menyimpan harga, hanya memeriksa nama layanan. Daftar nama ada di dua
tempat yang harus selalu sama: `src/orders/services.js` (backend) dan
`src/lib/catalog.js` (frontend). `tests/services.test.js` membandingkan keduanya jika
repo `frontend` ada di folder sebelah (atau lewat `FRONTEND_CATALOG_PATH`), jadi `npm test`
akan gagal bila daftarnya berbeda. Contoh nama layanan: `Cuci setrika kiloan 3 hari`,
`Cuci setrika kiloan same day`, `Kemeja 2 hari`. Layanan sepatu dan bedcover
belum dicantumkan karena belum dijawab UMKM.

Perlu disepakati:

- Nilai `service`: nama layanan seperti di `kb.json` atau kode tersendiri.
- Status pesanan: *use case* memakai `dijemput`, data pesanan sintetis tim DS
  memakai `diambil`. Pastikan artinya sama atau berbeda.
- Status awal pesanan sebelum dijemput.
- Apakah pukul 13.00 tepat masih diterima.
- Aturan tanggal merah untuk *same day* (saat ini hanya Minggu yang ditolak).

## Chat

`POST /api/v1/chat`

```json
{ "message": "cuci sepatu bisa same day?" }
```

```json
{
  "success": true,
  "data": {
    "intent": "layanan",
    "confidence": 0.91,
    "action": "escalate_admin",
    "answer": "Maaf, asisten otomatis kami sedang tidak bisa menjawab ini. Silakan hubungi admin Cinta Laundry."
  }
}
```

- `action`: `answer`, `open_order_form`, atau `escalate_admin`.
- `intent`, mengikuti label dataset tim DS: `pemesanan`, `status_pesanan`,
  `harga`, `layanan`, `jam_operasional`, `lokasi`, `komplain`, `sapaan_umum`.
- `message` wajib, maksimal 500 karakter (`400 VALIDATION_ERROR`).
- Bawaan **30 permintaan per 15 menit** untuk tiap alamat IP; lebih dari itu dibalas
  `429 TOO_MANY_REQUESTS`. Diatur dengan `CHAT_RATE_LIMIT_MAX` dan
  `CHAT_RATE_LIMIT_WINDOW_MS`.
- **Sumber jawaban**: jika `AI_SERVICE_URL` dan `AI_SERVICE_API_KEY` terisi, pesan diteruskan ke
  `POST {AI_SERVICE_URL}/chat` (header `X-API-Key`). Jika AI gagal (mati, lambat melewati
  `AI_TIMEOUT_MS`, menolak kunci, atau format salah), backend memakai jawaban **tiruan**
  (pencocokan kata kunci, `confidence` 0.5) dan tetap membalas `200`. Jika AI tidak dikonfigurasi,
  jawabannya selalu tiruan. Tiruan hanya menangani sapaan (`answer`) dan pemesanan
  (`open_order_form`); selebihnya `escalate_admin` dengan pesan sopan, karena tiruan tidak tahu
  harga, jam buka, atau lokasi dan tidak boleh mengarangnya. `503 AI_UNAVAILABLE` hanya muncul bila fungsi chat itu sendiri error.
- Hasil dari AI dirapikan: `confidence` dijepit ke 0 sampai 1, `action` di luar tiga nilai di atas
  menjadi `escalate_admin`.
- **Riwayat**: setiap jawaban dicatat di tabel `chat_logs` (`message`, `intent`, `confidence`,
  `action`, `answer`, `source`, `created_at`). `source` bernilai `ai` bila jawaban datang dari
  layanan AI dan `mock` bila jawaban tiruan (termasuk saat AI gagal), jadi riwayat tidak
  mengaku-aku jawaban tiruan sebagai jawaban AI. `source` tidak ikut di respons API. Gagal
  mencatat tidak menggagalkan jawaban. Isi `CHAT_LOG_MESSAGES=false` agar teks pesan pelanggan
  tidak disimpan (`message` menjadi `NULL`). Pesan dan kunci tidak pernah ditulis ke log server.
- Frontend tidak memanggil layanan AI secara langsung.
