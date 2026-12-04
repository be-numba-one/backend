const MAX_USERNAME = 100;
const MAX_PASSWORD_BYTES = 72;

export function parseLogin(body) {
  const errors = {};

  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  if (!username) errors.username = 'Wajib diisi.';
  else if (username.length > MAX_USERNAME) errors.username = `Maksimal ${MAX_USERNAME} karakter.`;

  const password = typeof body?.password === 'string' ? body.password : '';
  if (!password.trim()) errors.password = 'Wajib diisi.';
  else if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    errors.password = `Maksimal ${MAX_PASSWORD_BYTES} karakter.`;
  }

  return Object.keys(errors).length > 0 ? { errors } : { value: { username, password } };
}
