const DEFAULT_ORIGIN = 'http://localhost:5173';

// FRONTEND_ORIGIN boleh berisi beberapa alamat dipisah koma, misalnya domain deploy utama dan cadangannya.
// Garis miring di akhir dibuang karena header Origin peramban tidak pernah memuatnya.
export function parseAllowedOrigins(raw) {
  const origins = String(raw ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return origins.length > 0 ? origins : [DEFAULT_ORIGIN];
}
