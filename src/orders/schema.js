import { asObject, requiredText, z } from '../validation/validate.js';
import { findService } from './services.js';

const MAX = { customerName: 100, phone: 16, address: 500, service: 100 };
const MAX_NOTES = 500;

// .pipe() membuat pemeriksaan lanjutan (layanan dikenal, format HP) hanya berjalan
// kalau isian sudah lolos "wajib diisi" dan batas panjang.
export const orderSchema = z.preprocess(
  asObject,
  z
    .object({
      customerName: requiredText(MAX.customerName),
      phone: requiredText(MAX.phone).pipe(
        z.string().regex(/^(\+62|0)8\d{7,11}$/, 'Nomor HP tidak valid.'),
      ),
      address: requiredText(MAX.address),
      service: requiredText(MAX.service).pipe(
        z.string().refine(
          (name) => findService(name) !== null,
          'Layanan tidak dikenal. Pilih salah satu layanan yang tersedia.',
        ),
      ),
      sameDay: z.boolean('Harus true atau false.').optional(),
      // Catatan boleh kosong; null dan tidak diisi sama-sama menjadi teks kosong.
      notes: z.preprocess(
        (v) => v ?? '',
        z
          .string('Harus berupa teks.')
          .transform((text) => text.trim())
          .pipe(z.string().max(MAX_NOTES, `Maksimal ${MAX_NOTES} karakter.`)),
      ),
    })
    // Layanan same day selalu terkena batas jam, walau kotaknya tidak dicentang.
    .transform((order) => ({
      ...order,
      sameDay: order.sameDay === true || findService(order.service)?.sameDay === true,
    })),
);
