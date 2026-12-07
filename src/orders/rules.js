import { validate } from '../validation/validate.js';
import { orderSchema } from './schema.js';

export const STATUSES = ['dijemput', 'diproses', 'selesai'];

const OPEN_MINUTE = 8 * 60;
const CUTOFF_MINUTE = 13 * 60; // Asumsi: pukul 13.00 tepat masih diterima.

// Same day diterima Senin sampai Sabtu, pukul 08.00 sampai 13.00 WIB. Minggu libur.
// Tanggal merah belum diatur karena aturannya belum disepakati dengan PIC.
export function isSameDayOpen(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const text = (type) => parts.find((part) => part.type === type).value;
  if (text('weekday') === 'Sun') return false;

  const minute = Number(text('hour')) * 60 + Number(text('minute'));
  return minute >= OPEN_MINUTE && minute <= CUTOFF_MINUTE;
}

// Mengembalikan data yang sudah dibersihkan, atau daftar error per field.
// Aturannya ada di schema.js (Zod); fungsi ini menjaga bentuk hasil yang dipakai route.
export function parseOrder(body) {
  return validate(orderSchema, body);
}
