export const STATUSES = ['dijemput', 'diproses', 'selesai'];

const OPEN_MINUTE = 8 * 60;
const CUTOFF_MINUTE = 13 * 60; // Asumsi: pukul 13.00 tepat masih diterima.

export function isSameDayOpen(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type).value);
  const minute = get('hour') * 60 + get('minute');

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

  // Layanan bernama "same day" selalu terkena batas jam, walau kotaknya tidak dicentang.
  value.sameDay = body?.sameDay === true || /same\s*day/i.test(value.service);

  return Object.keys(errors).length > 0 ? { errors } : { value };
}
