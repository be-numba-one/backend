import cors from 'cors';
import express from 'express';

import { mockChat } from './chat/mockChat.js';
import { createAuthRouter } from './routes/auth.js';
import { createChatRouter } from './routes/chat.js';
import healthRouter from './routes/health.js';
import { createOrdersRouter } from './routes/orders.js';

const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173';

// Ketergantungan (database, secret JWT, jam, layanan chat, rate limit) dimasukkan dari luar supaya mudah dites.
export function createApp({
  orders = null,
  admins = null,
  jwtSecret,
  now = () => new Date(),
  chat = mockChat,
  loginRateLimit,
} = {}) {
  const app = express();

  // Percayai satu lapis reverse proxy agar deteksi req.ip tetap akurat saat di-deploy.
  app.set('trust proxy', 1);

  // Hanya frontend kita yang boleh membaca respons API dari browser.
  app.use(cors({ origin: FRONTEND_ORIGIN }));
  app.use(express.json({ limit: '100kb' }));

  app.use(healthRouter);
  app.use('/api/v1/auth', createAuthRouter({ admins, jwtSecret, loginRateLimit }));
  app.use('/api/v1/orders', createOrdersRouter({ orders, jwtSecret, now }));

  app.use('/api/v1/chat', createChatRouter({ chat }));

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
