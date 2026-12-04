import { createApp } from './app.js';
import { createAdminsRepository } from './auth/repository.js';
import { MIN_SECRET_LENGTH, resolveJwtSecret } from './auth/token.js';
import { createPool } from './db/pool.js';
import { createOrdersRepository } from './orders/repository.js';

const PORT = process.env.PORT ?? 3000;
const { DATABASE_URL, JWT_SECRET } = process.env;

if (!DATABASE_URL) console.warn('DATABASE_URL kosong: endpoint database membalas 503.');
if (!resolveJwtSecret(JWT_SECRET)) {
  console.warn(`JWT_SECRET kosong atau kurang dari ${MIN_SECRET_LENGTH} karakter: autentikasi admin membalas 503.`);
}

const pool = DATABASE_URL ? createPool(DATABASE_URL) : null;
const orders = pool ? createOrdersRepository(pool) : null;
const admins = pool ? createAdminsRepository(pool) : null;
const app = createApp({ orders, admins, jwtSecret: JWT_SECRET });

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Backend berjalan di http://localhost:${PORT}`);
});
