import { createApp } from './app.js';
import { createAdminsRepository } from './auth/repository.js';
import { MIN_SECRET_LENGTH, resolveJwtSecret } from './auth/token.js';
import { createAiChat, withFallback } from './chat/aiChat.js';
import { mockChat } from './chat/mockChat.js';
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

// AI service bila dikonfigurasi; bila gagal jawaban, pakai tiruan.
const aiUrl = process.env.AI_SERVICE_URL?.trim();
const aiKey = process.env.AI_SERVICE_API_KEY?.trim();
const chat = aiUrl && aiKey ? withFallback(createAiChat({baseUrl: aiUrl, apiKey: aiKey}), mockChat, (error) => console.warn('AI chat gagal, memakai jawaban tiruan:', error.message)) : mockChat;

const app = createApp({ orders, admins, jwtSecret: JWT_SECRET, chat });

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Backend berjalan di http://localhost:${PORT}`);
});
