import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (text) => createHash('sha256').update(text).digest();

// Pengaman SEMENTARA sampai login JWT ada. Tanpa token yang cukup panjang,
// endpoint admin tertutup sama sekali.
export function requireAdmin(adminToken) {
  return (req, res, next) => {
    if (!adminToken || adminToken.length < 16) {
      return res.status(503).json({
        success: false,
        error: { code: 'ADMIN_DISABLED', message: 'Akses admin belum diaktifkan.' },
      });
    }
    const [scheme, token] = (req.get('authorization') ?? '').split(' ');
    if (scheme !== 'Bearer' || !token || !timingSafeEqual(digest(token), digest(adminToken))) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Akses admin ditolak.' },
      });
    }
    next();
  };
}
