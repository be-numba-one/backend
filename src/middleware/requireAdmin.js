import { resolveJwtSecret, verifyAdminToken } from '../auth/token.js';

// Memverifikasi JWT admin dari header Authorization: Bearer <token>.
export function requireAdmin(jwtSecret) {
  return (req, res, next) => {
    const secret = resolveJwtSecret(jwtSecret);
    if (!secret) {
      return res.status(503).json({
        success: false,
        error: { code: 'ADMIN_DISABLED', message: 'Akses admin belum diaktifkan.' },
      });
    }

    const authHeader = req.get('authorization') ?? '';
    const [scheme, token, ...extra] = authHeader.trim().split(/\s+/);
    if (scheme !== 'Bearer' || !token || extra.length > 0) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Akses admin ditolak.' },
      });
    }

    try {
      const payload = verifyAdminToken(token, secret);
      req.admin = {
        id: payload.sub,
        username: payload.username,
        role: payload.role,
      };
      return next();
    } catch {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Akses admin ditolak.' },
      });
    }
  };
}
