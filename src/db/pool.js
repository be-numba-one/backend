import pg from 'pg';

export function createPool(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 5, connectionTimeoutMillis: 10000 });

  // Neon menidurkan database yang menganggur. Tanpa penangan ini, koneksi
  // yang terputus saat menganggur bisa mematikan proses Node.
  pool.on('error', (error) => console.error('Koneksi database terputus:', error.message));

  return pool;
}
