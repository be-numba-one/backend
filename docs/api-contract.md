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
| POST | `/api/v1/orders` | publik | rencana |
| GET | `/api/v1/orders` | admin | rencana |
| PATCH | `/api/v1/orders/:id/status` | admin | rencana |
| POST | `/api/v1/chat` | publik | rencana |

## Pesanan

`POST /api/v1/orders` (nama field masih usulan)

```json
{
  "customerName": "Budi",
  "phone": "08xxxxxxxxxx",
  "address": "Alamat jemput",
  "service": "cuci-setrika",
  "sameDay": true
}
```

Aturan:

- *Same day* hanya diterima pukul 08.00 sampai 13.00 WIB, diperiksa di server
  memakai jam server, bukan jam perangkat pelanggan.
- Status pesanan: `dijemput`, `diproses`, `selesai`.

Perlu disepakati: daftar layanan, status awal pesanan sebelum dijemput, dan
apakah pukul 13.00 tepat masih diterima.

## Chat

`POST /api/v1/chat`

```json
{ "message": "cuci sepatu bisa same day?" }
```

```json
{
  "success": true,
  "data": {
    "intent": "tanya_layanan",
    "confidence": 0.91,
    "action": "answer",
    "answer": "(jawaban dummy)"
  }
}
```

- `action`: `answer`, `open_order_form`, atau `escalate_admin`.
- Nama intent masih contoh, mengikuti daftar dari tim AI.
- Jika layanan AI mati, `error.code` bernilai `AI_UNAVAILABLE`.
- Frontend tidak memanggil layanan AI secara langsung.
