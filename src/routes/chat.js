import { Router } from 'express';

import { createChatRateLimiter } from '../middleware/rateLimit.js';

const MAX_LENGTH = 500;

// chatLogs opsional (null saat tanpa database). logMessages=false menyimpan hasil tanpa teks pesan.
// Fungsi chat boleh menandai asal jawaban lewat properti `source`, supaya jawaban cadangan tercatat jujur.
export function createChatRouter({ chat, chatLogs = null, logMessages = true, chatRateLimit }) {
  const router = Router();
  const chatLimiter = createChatRateLimiter(chatRateLimit);

  router.post('/', chatLimiter, async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > MAX_LENGTH) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: `Pesan wajib diisi, maksimal ${MAX_LENGTH} karakter.` },
      });
    }

    try {
      // `source` ('ai' atau 'mock') hanya untuk riwayat; tidak ikut ke respons. Tanpa tanda, dianggap tiruan.
      const { source = 'mock', ...result } = await chat(message);
      await recordChat(chatLogs, { ...result, message: logMessages ? message : null, source });
      res.json({ success: true, data: result });
    } catch (error) {
      // Isi pesan pelanggan sengaja tidak ikut dicatat.
      console.error('Layanan chat gagal:', error.message);
      res.status(503).json({
        success: false,
        error: { code: 'AI_UNAVAILABLE', message: 'Chat sedang gangguan.' },
      });
    }
  });

  return router;
}

// Gagal menyimpan riwayat tidak boleh menggagalkan jawaban untuk pelanggan.
async function recordChat(chatLogs, entry) {
  if (!chatLogs) return;
  try {
    await chatLogs.record(entry);
  } catch (error) {
    console.error('Riwayat chat gagal disimpan:', error.message);
  }
}
