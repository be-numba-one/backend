import { asObject, requiredText, z } from '../validation/validate.js';

const MAX_USERNAME = 100;
const MAX_PASSWORD_BYTES = 72;

export const loginSchema = z.preprocess(
  asObject,
  z.object({
    username: requiredText(MAX_USERNAME),
    // Kata sandi tidak di-trim agar spasi yang disengaja tidak berubah; yang diperiksa
    // hanya apakah ada isi bukan spasi dan batas 72 byte milik bcrypt.
    password: z
      .string('Wajib diisi.')
      .refine((v) => v.trim().length > 0, 'Wajib diisi.')
      .refine((v) => Buffer.byteLength(v, 'utf8') <= MAX_PASSWORD_BYTES, `Maksimal ${MAX_PASSWORD_BYTES} karakter.`),
  }),
);
