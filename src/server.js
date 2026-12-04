import { createApp } from './app.js';
import { createPool } from './db/pool.js';
import { createOrdersRepository } from './orders/repository.js';

const PORT = process.env.PORT ?? 3000;
const { DATABASE_URL, ADMIN_TOKEN } = process.env;

if (!DATABASE_URL) console.warn('DATABASE_URL kosong: endpoint pesanan membalas 503.');

const orders = DATABASE_URL ? createOrdersRepository(createPool(DATABASE_URL)) : null;
const app = createApp({ orders, adminToken: ADMIN_TOKEN });

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Backend berjalan di http://localhost:${PORT}`);
});
