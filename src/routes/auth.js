import { Router } from 'express';

import { verifyDummyPassword, verifyPassword } from '../auth/password.js';
import { parseLogin } from '../auth/rules.js';
import { resolveJwtSecret, signAdminToken } from '../auth/token.js';
import { createLoginRateLimiter } from '../middleware/rateLimit.js';

const fail = (res, status, code, message, extra) =>
  res.status(status).json({ success: false, error: { code, message, ...extra } });

export function createAuthRouter({ admins, jwtSecret, loginRateLimit } = {}) {
  const router = Router();
  const loginLimiter = createLoginRateLimiter(loginRateLimit);

  router.post('/login', loginLimiter, async (req, res) => {
    const { value, errors } = parseLogin(req.body);
    if (errors) {
      return fail(res, 400, 'VALIDATION_ERROR', 'Username dan password wajib diisi.', {
        fields: errors,
      });
    }

    if (!admins) {
      return fail(res, 503, 'DATABASE_UNAVAILABLE', 'Layanan autentikasi belum siap.');
    }

    const secret = resolveJwtSecret(jwtSecret);
    if (!secret) {
      return fail(res, 503, 'ADMIN_DISABLED', 'Akses admin belum diaktifkan.');
    }

    const admin = await admins.findByUsername(value.username);
    const isValid = admin
      ? await verifyPassword(value.password, admin.passwordHash)
      : (await verifyDummyPassword(value.password), false);

    if (!isValid) {
      return fail(res, 401, 'INVALID_CREDENTIALS', 'Username atau password salah.');
    }

    const token = signAdminToken(admin, secret);
    return res.status(200).json({ success: true, data: { token } });
  });

  return router;
}
