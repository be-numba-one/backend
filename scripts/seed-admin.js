import { hashPassword } from '../src/auth/password.js';
import { createAdminsRepository } from '../src/auth/repository.js';
import { createPool } from '../src/db/pool.js';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL belum diisi (isi di file .env atau sebagai variabel lingkungan).');
  process.exit(1);
}

const username = (process.argv[2] ?? process.env.ADMIN_USERNAME ?? '').trim();
const password = process.argv[3] ?? process.env.ADMIN_PASSWORD ?? '';

if (!username || !password.trim()) {
  console.error(
    'Cara pakai: npm run db:seed-admin -- <username> <password>\n' +
      'Atau isi ADMIN_USERNAME dan ADMIN_PASSWORD melalui environment variable.',
  );
  process.exit(1);
}

if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
  console.error('Password admin harus sepanjang 8 sampai 72 karakter.');
  process.exit(1);
}

const pool = createPool(process.env.DATABASE_URL);
const admins = createAdminsRepository(pool);

try {
  const passwordHash = await hashPassword(password);
  const saved = await admins.upsert({ username, passwordHash });
  console.log(`Akun admin "${saved.username}" siap digunakan (id: ${saved.id}).`);
} catch (error) {
  console.error('Gagal menyimpan akun admin:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
