import { Router } from 'express';

const MAX_LENGTH = 500;

export function createChatRouter({ chat }) {
  const router = Router();

  router.post('/', async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > MAX_LENGTH) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: `Pesan wajib diisi, maksimal ${MAX_LENGTH} karakter.` },
      });
    }

    try {
      res.json({ success: true, data: await chat(message) });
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
