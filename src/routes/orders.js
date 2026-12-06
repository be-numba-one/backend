import { Router } from 'express';

import { createOrderRateLimiter } from '../middleware/rateLimit.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { isSameDayOpen, parseOrder, STATUSES } from '../orders/rules.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fail = (res, status, code, message, extra) =>
  res.status(status).json({ success: false, error: { code, message, ...extra } });

export function createOrdersRouter({ orders, jwtSecret, now, orderRateLimit }) {
  const router = Router();
  const orderLimiter = createOrderRateLimiter(orderRateLimit);
  const admin = requireAdmin(jwtSecret);

  router.use((req, res, next) => {
    if (!orders) return fail(res, 503, 'DATABASE_UNAVAILABLE', 'Pesanan belum bisa diproses.');
    next();
  });

  router.post('/', orderLimiter, async (req, res) => {
    const { value, errors } = parseOrder(req.body);
    if (errors) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Periksa kembali isian pesanan.', { fields: errors });
    }
    // Memakai jam server, bukan jam perangkat pelanggan.
    if (value.sameDay && !isSameDayOpen(now())) {
      return fail(res, 422, 'SAME_DAY_CLOSED', 'Same day hanya diterima Senin sampai Sabtu, pukul 08.00 sampai 13.00 WIB.');
    }
    res.status(201).json({ success: true, data: await orders.create(value) });
  });

  router.get('/', admin, async (req, res) => {
    res.json({ success: true, data: await orders.list() });
  });

  router.patch('/:id/status', admin, async (req, res) => {
    const status = req.body?.status;
    if (!STATUSES.includes(status)) {
      return fail(res, 400, 'VALIDATION_ERROR', `Status harus salah satu dari: ${STATUSES.join(', ')}.`);
    }
    const order = UUID.test(req.params.id) ? await orders.updateStatus(req.params.id, status) : null;
    if (!order) return fail(res, 404, 'NOT_FOUND', 'Pesanan tidak ditemukan.');
    res.json({ success: true, data: order });
  });

  return router;
}
