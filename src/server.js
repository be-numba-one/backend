import { createApp } from './app.js';
import { createAdminsRepository } from './auth/repository.js';
import { MIN_SECRET_LENGTH, resolveJwtSecret } from './auth/token.js';
import { createAiChat, withFallback } from './chat/aiChat.js';
import { mockChat } from './chat/mockChat.js';
import { createChatLogsRepository } from './chat/repository.js';
import { createPool } from './db/pool.js';
import { createOrdersRepository } from './orders/repository.js';

const PORT = process.env.PORT ?? 3000;
const { DATABASE_URL, JWT_SECRET } = process.env;

if (!DATABASE_URL) console.warn('DATABASE_URL kosong: endpoint database membalas 503.');
if (!resolveJwtSecret(JWT_SECRET)) {
  console.warn(`JWT_SECRET kosong atau kurang dari ${MIN_SECRET_LENGTH} karakter: autentikasi admin membalas 503.`);
}

const aiTimeout = Number(process.env.AI_TIMEOUT_MS);
const aiTimeoutMs = Number.isInteger(aiTimeout) && aiTimeout > 0 ? aiTimeout : 15000;

const pool = DATABASE_URL ? createPool(DATABASE_URL) : null;
const orders = pool ? createOrdersRepository(pool) : null;
const admins = pool ? createAdminsRepository(pool) : null;

// AI service bila dikonfigurasi; bila gagal jawaban, pakai tiruan. Tiap hasil ditandai asalnya
// ('ai' atau 'mock') untuk riwayat chat, sehingga jawaban cadangan tidak tercatat sebagai jawaban AI.
const aiUrl = process.env.AI_SERVICE_URL?.trim();
const aiKey = process.env.AI_SERVICE_API_KEY?.trim();
const mockWithSource = async (message) => ({ ...(await mockChat(message)), source: 'mock' });
const aiChat = aiUrl && aiKey ? createAiChat({ baseUrl: aiUrl, apiKey: aiKey, timeoutMs: aiTimeoutMs }) : null;
const chat = aiChat
  ? withFallback(
        async (message) => ({ ...(await aiChat(message)), source: 'ai' }),
        mockWithSource,
        (error) => console.warn('AI chat gagal, memakai jawaban tiruan:', error.message),
      )
  : mockWithSource;
if (aiUrl && !aiKey) console.warn('AI_SERVICE_URL diisi tetapi AI_SERVICE_API_KEY kosong: chat memakai jawaban tiruan.');

const chatLogs = pool ? createChatLogsRepository(pool) : null;
const app = createApp({
  orders,
  admins,
  jwtSecret: JWT_SECRET,
  chat,
  chatLogs,
  logChatMessages: process.env.CHAT_LOG_MESSAGES?.trim().toLowerCase() !== 'false',
});

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Backend berjalan di http://localhost:${PORT}`);
});
