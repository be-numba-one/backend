import { findService } from './services.js';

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

const MAX = { customerName: 100, phone: 16, address: 500, service: 100 };
const MAX_NOTES = 500;

// Mengembalikan data yang sudah dibersihkan, atau daftar error per field.
export function parseOrder(body) {
  const value = {};
  const errors = {};

  for (const [field, max] of Object.entries(MAX)) {
    const text = typeof body?.[field] === 'string' ? body[field].trim() : '';
    if (!text) errors[field] = 'Wajib diisi.';
    else if (text.length > max) errors[field] = `Maksimal ${max} karakter.`;
    value[field] = text;
  }

  if (!errors.service && !findService(value.service)) {
    errors.service = 'Layanan tidak dikenal. Pilih salah satu layanan yang tersedia.';
  }
  if (!errors.phone && !/^(\+62|0)8\d{7,11}$/.test(value.phone)) {
    errors.phone = 'Nomor HP tidak valid.';
  }
  if (body?.sameDay !== undefined && typeof body.sameDay !== 'boolean') {
    errors.sameDay = 'Harus true atau false.';
  }

  // Catatan boleh kosong.
  const notes = body?.notes ?? '';
  if (typeof notes !== 'string') errors.notes = 'Harus berupa teks.';
  else if (notes.trim().length > MAX_NOTES) errors.notes = `Maksimal ${MAX_NOTES} karakter.`;
  else value.notes = notes.trim();

  // Layanan same day selalu terkena batas jam, walau kotaknya tidak dicentang.
  value.sameDay = body?.sameDay === true || findService(value.service)?.sameDay === true;

  return Object.keys(errors).length > 0 ? { errors } : { value };
}
