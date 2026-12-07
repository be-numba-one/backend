# Tabel kasus uji: backend Cinta Laundry

Dibuat dari judul tes otomatis per 7 Desember 2026 (72 kasus). Judul tes menyatakan perilaku yang diharapkan. Kolom hasil diambil saat tabel dibuat; status terbaru: jalankan `npm test`. Dokumen ini disalin ke Project Brief bila perlu.

| No | Area | Kasus uji (perilaku yang diharapkan) | Berkas | Hasil 7 Des |
| --- | --- | --- | --- | --- |
| 1 | Klien layanan AI | AI chat memetakan hasil dan mengirim pesan dengan header kunci | `tests/aiChat.test.js` | Lulus |
| 2 | Klien layanan AI | baseUrl dengan trailing slash tidak membuat double slash | `tests/aiChat.test.js` | Lulus |
| 3 | Klien layanan AI | respons AI service yang tidak ok membuat chat throw | `tests/aiChat.test.js` | Lulus |
| 4 | Klien layanan AI | payload tanpa answer membuat chat throw | `tests/aiChat.test.js` | Lulus |
| 5 | Klien layanan AI | baseUrl atau apiKey kosong membuat chat throw tanpa memanggil fetch | `tests/aiChat.test.js` | Lulus |
| 6 | Klien layanan AI | withFallback memakai fallback dan memanggil onError bila primary gagal | `tests/aiChat.test.js` | Lulus |
| 7 | Klien layanan AI | withFallback memakai hasil primary dan tidak memanggil fallback bila sukses | `tests/aiChat.test.js` | Lulus |
| 8 | Klien layanan AI | aksi di luar kontrak menjadi escalate_admin dan confidence dijepit ke 0..1 | `tests/aiChat.test.js` | Lulus |
| 9 | Login admin | hashPassword memakai standar bcrypt cost factor 12 | `tests/auth.test.js` | Lulus |
| 10 | Login admin | POST /api/v1/auth/login valid mengembalikan 200 dan JWT 24h | `tests/auth.test.js` | Lulus |
| 11 | Login admin | POST /api/v1/auth/login menolak password salah dan username tidak dikenal dengan 401 | `tests/auth.test.js` | Lulus |
| 12 | Login admin | POST /api/v1/auth/login menolak input kosong atau tidak valid dengan 400 VALIDATION_ERROR | `tests/auth.test.js` | Lulus |
| 13 | Login admin | requireAdmin menolak token kedaluwarsa atau role bukan admin dengan 401 UNAUTHORIZED | `tests/auth.test.js` | Lulus |
| 14 | Login admin | admins.upsert bersifat idempoten saat memperbarui password admin | `tests/auth.test.js` | Lulus |
| 15 | Login admin | JWT_SECRET kurang dari 32 karakter dianggap tidak dikonfigurasi | `tests/auth.test.js` | Lulus |
| 16 | Chat (jawaban tiruan) | pesan pemesanan mengarahkan ke form | `tests/chat.test.js` | Lulus |
| 17 | Chat (jawaban tiruan) | komplain diteruskan ke admin | `tests/chat.test.js` | Lulus |
| 18 | Chat (jawaban tiruan) | jawaban tiruan pantas dibaca pelanggan: tanpa teks dummy dan tanpa mengarang fakta | `tests/chat.test.js` | Lulus |
| 19 | Chat (jawaban tiruan) | pesan kosong, bukan teks, atau terlalu panjang ditolak | `tests/chat.test.js` | Lulus |
| 20 | Chat (jawaban tiruan) | layanan chat yang gagal dibalas AI_UNAVAILABLE | `tests/chat.test.js` | Lulus |
| 21 | Riwayat chat (database) | hasil chat disimpan lengkap dengan sumber, dan balasan ke pelanggan tidak memuat source | `tests/chatLogs.test.js` | Lulus |
| 22 | Riwayat chat (database) | tanpa tanda source, riwayat bersumber mock (jawaban tiruan bawaan) | `tests/chatLogs.test.js` | Lulus |
| 23 | Riwayat chat (database) | logChatMessages=false menyimpan hasil tanpa teks pesan pelanggan | `tests/chatLogs.test.js` | Lulus |
| 24 | Riwayat chat (database) | layanan AI gagal: 503 AI_UNAVAILABLE dan tidak ada baris riwayat | `tests/chatLogs.test.js` | Lulus |
| 25 | Riwayat chat (database) | riwayat gagal disimpan (database bermasalah): pelanggan tetap menerima jawaban | `tests/chatLogs.test.js` | Lulus |
| 26 | Riwayat chat (database) | AI gagal lalu jawaban cadangan dipakai: pelanggan terlayani, riwayat mencatat source mock | `tests/chatLogs.test.js` | Lulus |
| 27 | Riwayat chat (database) | tanpa chatLogs (tanpa database), chat tetap berjalan | `tests/chatLogs.test.js` | Lulus |
| 28 | Riwayat chat (database) | baris riwayat menolak sumber di luar ai dan mock | `tests/chatLogs.test.js` | Lulus |
| 29 | CORS | parseAllowedOrigins: koma, spasi, garis miring akhir, dan kosong | `tests/cors.test.js` | Lulus |
| 30 | CORS | CORS hanya mengizinkan origin yang terdaftar, termasuk bila ada beberapa | `tests/cors.test.js` | Lulus |
| 31 | Kesehatan server | GET /health mengembalikan status ok | `tests/health.test.js` | Lulus |
| 32 | Kesehatan server | route yang tidak ada mengembalikan 404 | `tests/health.test.js` | Lulus |
| 33 | Kesehatan server | JSON rusak mengembalikan 400 | `tests/health.test.js` | Lulus |
| 34 | Pesanan (API) | pesanan tersimpan lalu bisa dilihat dan diubah admin memakai JWT hasil login | `tests/orders.test.js` | Lulus |
| 35 | Pesanan (API) | isian tidak lengkap ditolak dengan rincian per field | `tests/orders.test.js` | Lulus |
| 36 | Pesanan (API) | same day ditolak setelah jam 13, termasuk lewat nama layanan | `tests/orders.test.js` | Lulus |
| 37 | Pesanan (API) | same day lewat API: 07.59 ditolak, 08.00 dan 13.00 diterima, 13.01 ditolak | `tests/orders.test.js` | Lulus |
| 38 | Pesanan (API) | same day ditolak pada hari Minggu, pesanan biasa tetap diterima | `tests/orders.test.js` | Lulus |
| 39 | Pesanan (API) | nama layanan di luar katalog ditolak, semua layanan katalog diterima | `tests/orders.test.js` | Lulus |
| 40 | Pesanan (API) | endpoint admin GET dan PATCH menolak akses tanpa token atau dengan token palsu | `tests/orders.test.js` | Lulus |
| 41 | Pesanan (API) | catatan opsional disimpan, dan isian yang salah ditolak | `tests/orders.test.js` | Lulus |
| 42 | Pesanan (API) | schema.sql menambahkan kolom catatan ke tabel lama tanpa menghapus data | `tests/orders.test.js` | Lulus |
| 43 | Pesanan (API) | status asing ditolak dan id tidak dikenal 404 | `tests/orders.test.js` | Lulus |
| 44 | Pesanan (API) | tanpa JWT_SECRET dan tanpa database, akses tertutup | `tests/orders.test.js` | Lulus |
| 45 | Pembatasan laju | konfigurasi bawaan menetapkan 5 percobaan gagal per 15 menit dengan respons 429 standar | `tests/rateLimit.test.js` | Lulus |
| 46 | Pembatasan laju | skipSuccessfulRequests: login berhasil berkali-kali tidak memicu 429, sedangkan login gagal memicu 429 | `tests/rateLimit.test.js` | Lulus |
| 47 | Pembatasan laju | saat bawaan TRUST_PROXY=0, mengganti-ganti X-Forwarded-For tidak dapat mem-bypass rate limit | `tests/rateLimit.test.js` | Lulus |
| 48 | Pembatasan laju | saat TRUST_PROXY=1 aktif, header X-Forwarded-For dengan IP berbeda dihitung terpisah | `tests/rateLimit.test.js` | Lulus |
| 49 | Pembatasan laju | penghitung rate limit terisolasi antar instance createApp dan pulih setelah windowMs habis | `tests/rateLimit.test.js` | Lulus |
| 50 | Pembatasan laju | windowMs di atas 2147483647 atau tidak valid dikembalikan ke bawaan tanpa TimeoutOverflowWarning | `tests/rateLimit.test.js` | Lulus |
| 51 | Pembatasan laju | variabel environment LOGIN_RATE_LIMIT_MAX dan LOGIN_RATE_LIMIT_WINDOW_MS terbaca bila opsi tidak dioper | `tests/rateLimit.test.js` | Lulus |
| 52 | Pembatasan laju | POST /orders dibatasi per IP, GET dan endpoint lain tidak ikut terhitung | `tests/rateLimit.test.js` | Lulus |
| 53 | Pembatasan laju | POST /chat dibatasi per IP dan penghitungnya terpisah dari pesanan | `tests/rateLimit.test.js` | Lulus |
| 54 | Pembatasan laju | batas pesanan dan chat bawaan, serta variabel environment-nya | `tests/rateLimit.test.js` | Lulus |
| 55 | Batas jam same day | same day pada 07.59.59 WIB ditolak | `tests/sameDayHours.test.js` | Lulus |
| 56 | Batas jam same day | same day pada 08.00.00 WIB diterima | `tests/sameDayHours.test.js` | Lulus |
| 57 | Batas jam same day | same day pada 12.59.59 WIB diterima | `tests/sameDayHours.test.js` | Lulus |
| 58 | Batas jam same day | same day pada 13.00.00 WIB diterima | `tests/sameDayHours.test.js` | Lulus |
| 59 | Batas jam same day | same day pada 13.00.59 WIB diterima | `tests/sameDayHours.test.js` | Lulus |
| 60 | Batas jam same day | same day pada 13.01.00 WIB ditolak | `tests/sameDayHours.test.js` | Lulus |
| 61 | Batas jam same day | same day diterima Senin sampai Sabtu dan ditolak hari Minggu pada jam yang sama | `tests/sameDayHours.test.js` | Lulus |
| 62 | Batas jam same day | batas jam dan hari memakai zona WIB, bukan UTC | `tests/sameDayHours.test.js` | Lulus |
| 63 | Header keamanan | respons membawa header keamanan dan tidak membocorkan Express | `tests/securityHeaders.test.js` | Lulus |
| 64 | Header keamanan | HSTS hanya dikirim lewat HTTPS (X-Forwarded-Proto dari proxy tepercaya) | `tests/securityHeaders.test.js` | Lulus |
| 65 | Header keamanan | preflight CORS tetap berfungsi dan tidak diblokir header keamanan | `tests/securityHeaders.test.js` | Lulus |
| 66 | Daftar layanan | nama layanan unik dan tidak melebihi batas panjang | `tests/services.test.js` | Lulus |
| 67 | Daftar layanan | daftar layanan backend sama dengan katalog frontend | `tests/services.test.js` | Lulus |
| 68 | Validasi skema (Zod) | pesanan valid dibersihkan: teks di-trim, catatan kosong, sameDay mengikuti layanan | `tests/validation.test.js` | Lulus |
| 69 | Validasi skema (Zod) | body kosong atau bukan objek: semua field wajib melapor "Wajib diisi." | `tests/validation.test.js` | Lulus |
| 70 | Validasi skema (Zod) | pesan error pesanan per aturan | `tests/validation.test.js` | Lulus |
| 71 | Validasi skema (Zod) | isian wajib yang kosong tidak ikut dinilai format atau katalognya | `tests/validation.test.js` | Lulus |
| 72 | Validasi skema (Zod) | login: trim username, sandi tidak di-trim, batas 72 byte | `tests/validation.test.js` | Lulus |

