import { createApp } from './app.js';
import { createAdminsRepository } from './auth/repository.js';
import { MIN_SECRET_LENGTH, resolveJwtSecret } from './auth/token.js';
import { DEFAULT_AI_TIMEOUT_MS, createAiChat } from './chat/aiClient.js';
import { createChatLogsRepository } from './chat/repository.js';
import { createPool } from './db/pool.js';
import { createOrdersRepository } from './orders/repository.js';

const PORT = process.env.PORT ?? 3000;
const { DATABASE_URL, JWT_SECRET, AI_SERVICE_URL, AI_SERVICE_API_KEY, AI_TIMEOUT_MS, CHAT_LOG_MESSAGES } = process.env;

if (!DATABASE_URL) console.warn('DATABASE_URL kosong: endpoint database membalas 503.');
if (!resolveJwtSecret(JWT_SECRET)) {
  console.warn(`JWT_SECRET kosong atau kurang dari ${MIN_SECRET_LENGTH} karakter: autentikasi admin membalas 503.`);
}

// Tanpa AI_SERVICE_URL, chat memakai jawaban tiruan (pengembangan lokal). Dengan URL, semua
// pertanyaan diteruskan ke layanan AI; jika layanan mati, pelanggan menerima 503 AI_UNAVAILABLE.
const aiTimeout = Number(AI_TIMEOUT_MS);
const chat = AI_SERVICE_URL
  ? createAiChat({
      baseUrl: AI_SERVICE_URL,
      apiKey: AI_SERVICE_API_KEY,
      timeoutMs: Number.isInteger(aiTimeout) && aiTimeout > 0 ? aiTimeout : DEFAULT_AI_TIMEOUT_MS,
    })
  : undefined;
console.log(AI_SERVICE_URL ? 'Chat memakai layanan AI.' : 'AI_SERVICE_URL kosong: chat memakai jawaban tiruan.');
if (AI_SERVICE_URL && !AI_SERVICE_API_KEY) console.warn('AI_SERVICE_API_KEY kosong: layanan AI kemungkinan menolak permintaan.');

const pool = DATABASE_URL ? createPool(DATABASE_URL) : null;
const orders = pool ? createOrdersRepository(pool) : null;
const admins = pool ? createAdminsRepository(pool) : null;
const chatLogs = pool ? createChatLogsRepository(pool) : null;
const app = createApp({
  orders,
  admins,
  jwtSecret: JWT_SECRET,
  chat,
  chatLogs,
  chatSource: AI_SERVICE_URL ? 'ai' : 'mock',
  logChatMessages: CHAT_LOG_MESSAGES?.trim().toLowerCase() !== 'false',
});

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Backend berjalan di http://localhost:${PORT}`);
});
