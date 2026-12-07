import cors from 'cors';
import express from 'express';

import { mockChat } from './chat/mockChat.js';
import { parseAllowedOrigins } from './middleware/allowedOrigins.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { createAuthRouter } from './routes/auth.js';
import { createChatRouter } from './routes/chat.js';
import healthRouter from './routes/health.js';
import { createOrdersRouter } from './routes/orders.js';


export function resolveTrustProxy(explicitValue, envValue = process.env.TRUST_PROXY) {
  const raw = explicitValue !== undefined ? explicitValue : envValue;
  if (raw === undefined || raw === null) return 0;

  if (typeof raw === 'boolean') return raw;

  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw >= 0 ? raw : 0;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    if (trimmed === '') return 0;
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed);
      return Number.isSafeInteger(parsed) ? parsed : 0;
    }
  }

  return 0;
}

// Ketergantungan (database, secret JWT, jam, layanan chat, rate limit, proxy) dimasukkan dari luar supaya mudah dites.
export function createApp({
  orders = null,
  admins = null,
  jwtSecret,
  now = () => new Date(),
  chat = mockChat,
  chatLogs = null,
  logChatMessages = true,
  loginRateLimit,
  orderRateLimit,
  chatRateLimit,
  trustProxy,
  frontendOrigin = process.env.FRONTEND_ORIGIN,
} = {}) {
  const app = express();

  // Bawaan 0 (abaikan X-Forwarded-For saat lokal); setel TRUST_PROXY=1 di balik reverse proxy produksi.
  app.set('trust proxy', resolveTrustProxy(trustProxy));
  app.disable('x-powered-by');
  app.use(securityHeaders);

  // Hanya frontend kita yang boleh membaca respons API dari browser (satu atau beberapa alamat).
  app.use(cors({ origin: parseAllowedOrigins(frontendOrigin) }));
  app.use(express.json({ limit: '100kb' }));

  app.use(healthRouter);
  app.use('/api/v1/auth', createAuthRouter({ admins, jwtSecret, loginRateLimit }));
  app.use('/api/v1/orders', createOrdersRouter({ orders, jwtSecret, now, orderRateLimit }));

  app.use('/api/v1/chat', createChatRouter({ chat, chatLogs, logMessages: logChatMessages, chatRateLimit }));

  // Tidak ada route yang cocok.
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Alamat tidak ditemukan.' },
    });
  });

  // Semua error berakhir di sini. Express mengenalinya dari empat parameter.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    const status = err.status ?? 500;
    if (status >= 500) console.error(err);

    res.status(status).json({
      success: false,
      error:
        status >= 500
          ? { code: 'INTERNAL_ERROR', message: 'Terjadi gangguan pada server.' }
          : { code: 'BAD_REQUEST', message: 'Permintaan tidak valid.' },
    });
  });

  return app;
}
