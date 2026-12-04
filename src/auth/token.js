import jwt from 'jsonwebtoken';

export const TOKEN_EXPIRES_IN = '24h';

export function resolveJwtSecret(jwtSecret) {
  const raw = jwtSecret === undefined ? process.env.JWT_SECRET : jwtSecret;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

export function signAdminToken(admin, jwtSecret) {
  const secret = resolveJwtSecret(jwtSecret);
  if (!secret) throw new Error('JWT_SECRET belum dikonfigurasi.');

  return jwt.sign(
    {
      sub: String(admin.id),
      id: admin.id,
      username: admin.username,
      role: 'admin',
    },
    secret,
    { algorithm: 'HS256', expiresIn: TOKEN_EXPIRES_IN },
  );
}

export function verifyAdminToken(token, jwtSecret) {
  const secret = resolveJwtSecret(jwtSecret);
  if (!secret) throw new Error('JWT_SECRET belum dikonfigurasi.');

  const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  if (!payload || typeof payload !== 'object' || payload.role !== 'admin' || !payload.sub) {
    throw new Error('Payload token admin tidak valid.');
  }
  return payload;
}
