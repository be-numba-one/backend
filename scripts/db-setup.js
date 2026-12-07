import { readFile } from 'node:fs/promises';

import { createPool } from '../src/db/pool.js';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL belum diisi (isi di file .env atau sebagai variabel lingkungan).');
  process.exit(1);
}

const pool = createPool(process.env.DATABASE_URL);

try {
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  console.log('Database tersambung dan tabel orders serta admins siap.');
} catch (error) {
  console.error('Gagal menyiapkan database:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
