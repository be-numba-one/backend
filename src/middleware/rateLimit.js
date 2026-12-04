import { rateLimit } from 'express-rate-limit';

export const DEFAULT_LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const DEFAULT_LOGIN_MAX_ATTEMPTS = 5;

function resolvePositiveInt(explicitValue, envValue, fallback) {
  const raw = explicitValue !== undefined ? explicitValue : envValue;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

// Membuat instance rate limiter terisolasi khusus untuk endpoint login admin.
export function createLoginRateLimiter({ windowMs, max, limit } = {}) {
  const resolvedWindowMs = resolvePositiveInt(
    windowMs,
    process.env.LOGIN_RATE_LIMIT_WINDOW_MS,
    DEFAULT_LOGIN_WINDOW_MS,
  );
  const resolvedMax = resolvePositiveInt(
    max ?? limit,
    process.env.LOGIN_RATE_LIMIT_MAX,
    DEFAULT_LOGIN_MAX_ATTEMPTS,
  );

  return rateLimit({
    windowMs: resolvedWindowMs,
    limit: resolvedMax,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat lagi.',
        },
      });
    },
  });
}
