import { z } from 'zod';

// Jembatan antara Zod dan kontrak error API: hasilnya selalu { value } atau { errors }, dengan
// errors berupa { namaField: pesan pertama }. Kontrak ini yang dipakai route dan frontend,
// jadi mengganti pustaka validasi tidak mengubah isi respons.
export function validate(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return { value: result.data };

  const errors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field !== undefined && !(field in errors)) errors[field] = issue.message;
  }
  return { errors };
}

// Body yang bukan objek biasa (null, array, teks) diperlakukan sebagai objek kosong,
// sehingga semua field wajib melaporkan "Wajib diisi." seperti sebelumnya.
export const asObject = (input) =>
  input !== null && typeof input === 'object' && !Array.isArray(input) ? input : {};

// Teks wajib: bukan teks atau kosong setelah di-trim dianggap belum diisi.
export const requiredText = (max) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() : ''),
    z.string().min(1, 'Wajib diisi.').max(max, `Maksimal ${max} karakter.`),
  );

export { z };
