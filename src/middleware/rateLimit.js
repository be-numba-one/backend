import { rateLimit } from 'express-rate-limit';

export const DEFAULT_LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const DEFAULT_LOGIN_MAX_ATTEMPTS = 5;
export const DEFAULT_ORDER_WINDOW_MS = 15 * 60 * 1000;
export const DEFAULT_ORDER_MAX_REQUESTS = 10;
export const DEFAULT_CHAT_WINDOW_MS = 15 * 60 * 1000;
export const DEFAULT_CHAT_MAX_REQUESTS = 30;
export const MAX_WINDOW_MS = 2_147_483_647;

function resolvePositiveInt(
  explicitValue,
  envValue,
  fallback,
  maxAllowed = Number.MAX_SAFE_INTEGER,
) {
  const raw = explicitValue !== undefined ? explicitValue : envValue;
  if (typeof raw !== 'number' && typeof raw !== 'string') {
    return fallback;
  }
  if (typeof raw === 'string' && raw.trim() === '') {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > maxAllowed) {
    return fallback;
  }
  return parsed;
}

function buildLimiter({ windowMs, envWindow, defaultWindowMs, max, envMax, defaultMax, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs: resolvePositiveInt(windowMs, process.env[envWindow], defaultWindowMs, MAX_WINDOW_MS),
    limit: resolvePositiveInt(max, process.env[envMax], defaultMax),
    skipSuccessfulRequests,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: { code: 'TOO_MANY_REQUESTS', message },
      });
    },
  });
}

// Membuat instance rate limiter terisolasi khusus untuk endpoint login admin.
export function createLoginRateLimiter({ windowMs, max, limit } = {}) {
  return buildLimiter({
    windowMs,
    envWindow: 'LOGIN_RATE_LIMIT_WINDOW_MS',
    defaultWindowMs: DEFAULT_LOGIN_WINDOW_MS,
    max: max ?? limit,
    envMax: 'LOGIN_RATE_LIMIT_MAX',
    defaultMax: DEFAULT_LOGIN_MAX_ATTEMPTS,
    message: 'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat lagi.',
    skipSuccessfulRequests: true,
  });
}

// Pembatas POST /orders. Semua permintaan dihitung, termasuk yang gagal validasi,
// karena endpoint ini terbuka untuk umum tanpa login.
export function createOrderRateLimiter({ windowMs, max, limit } = {}) {
  return buildLimiter({
    windowMs,
    envWindow: 'ORDER_RATE_LIMIT_WINDOW_MS',
    defaultWindowMs: DEFAULT_ORDER_WINDOW_MS,
    max: max ?? limit,
    envMax: 'ORDER_RATE_LIMIT_MAX',
    defaultMax: DEFAULT_ORDER_MAX_REQUESTS,
    message: 'Terlalu banyak pesanan dari perangkat ini. Silakan coba lagi beberapa saat lagi.',
  });
}

// Pembatas POST /chat. Nantinya setiap pesan memanggil layanan AI, jadi dibatasi lebih longgar
// dari pesanan tetapi tetap ada batasnya agar kuota AI tidak habis.
export function createChatRateLimiter({ windowMs, max, limit } = {}) {
  return buildLimiter({
    windowMs,
    envWindow: 'CHAT_RATE_LIMIT_WINDOW_MS',
    defaultWindowMs: DEFAULT_CHAT_WINDOW_MS,
    max: max ?? limit,
    envMax: 'CHAT_RATE_LIMIT_MAX',
    defaultMax: DEFAULT_CHAT_MAX_REQUESTS,
    message: 'Terlalu banyak pesan chat. Silakan coba lagi beberapa saat lagi.',
  });
}
