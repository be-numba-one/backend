import bcrypt from 'bcryptjs';

export const BCRYPT_COST = 12;

// Hash pembanding saat username tidak ditemukan supaya waktu respons tetap seragam.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-untuk-timing', BCRYPT_COST);

export async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export async function verifyDummyPassword(password) {
  return bcrypt.compare(password, DUMMY_HASH);
}
