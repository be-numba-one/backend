import { validate } from '../validation/validate.js';
import { loginSchema } from './schema.js';

// Aturan ada di schema.js (Zod); fungsi ini menjaga bentuk hasil { value } atau { errors }.
export function parseLogin(body) {
  return validate(loginSchema, body);
}
