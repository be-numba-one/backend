import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { SERVICES } from '../src/orders/services.js';

// Penjaga agar daftar layanan backend tidak berbeda dari katalog frontend.
// Frontend dicari di folder sebelah (../frontend) atau lewat FRONTEND_CATALOG_PATH.
// Jika tidak ditemukan (misalnya di CI yang hanya mengambil repo ini), tes dilewati.
const catalogPath = new URL(
  process.env.FRONTEND_CATALOG_PATH
    ? pathToFileURL(process.env.FRONTEND_CATALOG_PATH)
    : '../../frontend/src/lib/catalog.js',
  import.meta.url,
);
const hasFrontend = existsSync(catalogPath);

test('nama layanan unik dan tidak melebihi batas panjang', () => {
  const names = SERVICES.map((service) => service.name);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.ok(name.length > 0 && name.length <= 100, name);
});

test(
  'daftar layanan backend sama dengan katalog frontend',
  { skip: hasFrontend ? false : 'repo frontend tidak ditemukan' },
  async () => {
    const { SERVICE_GROUPS } = await import(catalogPath.href);
    const frontend = SERVICE_GROUPS.flatMap((group) => group.items).map((item) => ({
      name: item.name,
      sameDay: item.sameDay === true,
    }));
    const backend = SERVICES.map((item) => ({ name: item.name, sameDay: item.sameDay === true }));

    const sortByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));
    assert.deepEqual(
      sortByName(backend),
      sortByName(frontend),
      'Daftar layanan backend (src/orders/services.js) berbeda dari frontend (src/lib/catalog.js).',
    );
  },
);
