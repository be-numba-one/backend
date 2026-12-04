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
| POST | `/api/v1/auth/login` | publik | rencana |
| POST | `/api/v1/orders` | publik | sudah ada |
| GET | `/api/v1/orders` | admin | sudah ada |
| PATCH | `/api/v1/orders/:id/status` | admin | sudah ada |
| POST | `/api/v1/chat` | publik | tiruan |

## Pesanan

`POST /api/v1/orders` (nama field masih usulan)

```json
{
  "customerName": "Budi",
  "phone": "08xxxxxxxxxx",
  "address": "Alamat jemput",
  "service": "Cuci setrika kiloan 3 hari",
  "sameDay": true
}
```

Balasan sukses `201`, `data` berisi isian di atas ditambah `id`, `status`, dan
`createdAt`. Kegagalan: `400 VALIDATION_ERROR` (rincian di `error.fields`),
`422 SAME_DAY_CLOSED`, `503 DATABASE_UNAVAILABLE`.

Endpoint admin sementara memakai header `Authorization: Bearer <ADMIN_TOKEN>`
sampai login tersedia.

Aturan:

- Layanan yang namanya memuat "same day" otomatis dianggap *same day*.
- *Same day* hanya diterima pukul 08.00 sampai 13.00 WIB, diperiksa di server
  memakai jam server, bukan jam perangkat pelanggan.
- Status pesanan: `dijemput`, `diproses`, `selesai`.

Daftar layanan dan harga mengacu pada `knowledge_base/kb.json` di repository
`data-science` (jangan disalin manual di banyak tempat). Contoh nama layanan:
`Cuci setrika kiloan 3 hari`, `Same day kiloan`, `Kemeja 2 hari`. Beberapa
layanan belum berharga atau belum dijawab UMKM, misalnya sepatu dan bedcover.

Perlu disepakati:

- Nilai `service`: nama layanan seperti di `kb.json` atau kode tersendiri.
- Status pesanan: *use case* memakai `dijemput`, data pesanan sintetis tim DS
  memakai `diambil`. Pastikan artinya sama atau berbeda.
- Status awal pesanan sebelum dijemput.
- Apakah pukul 13.00 tepat masih diterima.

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
    "answer": "(jawaban dummy)"
  }
}
```

- `action`: `answer`, `open_order_form`, atau `escalate_admin`.
- `intent`, mengikuti label dataset tim DS: `pemesanan`, `status_pesanan`,
  `harga`, `layanan`, `jam_operasional`, `lokasi`, `komplain`, `sapaan_umum`.
- `message` wajib, maksimal 500 karakter (`400 VALIDATION_ERROR`).
- Jika layanan AI mati, balasannya `503` dengan `error.code` `AI_UNAVAILABLE`.
- Saat ini jawabannya **tiruan** (pencocokan kata kunci, `confidence` selalu 0.5).
- Frontend tidak memanggil layanan AI secara langsung.
