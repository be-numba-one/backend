// Header keamanan dasar untuk API JSON. Tanpa dependensi tambahan karena yang dibutuhkan hanya beberapa baris.
// Sengaja TIDAK memasang Cross-Origin-Resource-Policy: API ini memang dibaca lintas origin oleh frontend (lihat CORS).
export function securityHeaders(req, res, next) {
  res.removeHeader('X-Powered-By');
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    // API ini hanya mengirim JSON; tidak ada skrip, gaya, atau bingkai yang sah dari sini.
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    // Respons memuat data pesanan dan token: jangan disimpan cache peramban atau perantara.
    'Cache-Control': 'no-store',
  });
  // HSTS hanya bermakna lewat HTTPS. req.secure benar bila proxy tepercaya meneruskan X-Forwarded-Proto: https.
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000');
  next();
}
