// Daftar layanan yang boleh dipesan. Harus sama dengan SERVICE_GROUPS di
// frontend/src/lib/catalog.js. Jika salah satu berubah, ubah keduanya.
// Harga sengaja tidak disimpan di sini: server hanya memeriksa nama layanan.
export const SERVICES = [
  { name: 'Cuci setrika kiloan 3 hari' },
  { name: 'Cuci setrika kiloan 2 hari' },
  { name: 'Cuci setrika kiloan 1 hari' },
  { name: 'Cuci setrika kiloan same day', sameDay: true },
  { name: 'Cuci lipat' },
  { name: 'Setrika saja' },
  { name: 'Baju satuan 3 hari' },
  { name: 'Kemeja 1 hari' },
  { name: 'Kemeja 2 hari' },
  { name: 'Kemeja 3 hari' },
  { name: 'Jaket/hoodie/sweater 1 hari' },
  { name: 'Jaket/hoodie/sweater 2 hari' },
  { name: 'Jaket/hoodie/sweater 3 hari' },
  { name: 'Jas/almamater 3 hari' },
  { name: 'Paket baju profesi 3 hari' },
  { name: 'Jas tebal/jas pengantin 4 hari' },
  { name: 'Celana bahan/jeans 3 hari' },
];

const BY_NAME = new Map(SERVICES.map((service) => [service.name, service]));

export const findService = (name) => BY_NAME.get(name) ?? null;
