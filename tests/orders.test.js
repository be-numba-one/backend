import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

import { createApp } from '../src/app.js';
import { createOrdersRepository } from '../src/orders/repository.js';

// PGlite: PostgreSQL yang berjalan di dalam proses tes. Tidak menyentuh Neon.
const TOKEN = 'token-khusus-pengujian';
let db;
let server;
let url;
let clock = new Date('2026-12-04T09:00:00+07:00');

before(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  const app = createApp({ orders: createOrdersRepository(db), adminToken: TOKEN, now: () => clock });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  url = `http://localhost:${server.address().port}/api/v1/orders`;
});

after(async () => {
  server.close();
  await db.close();
});

const order = {
  customerName: "Budi O'Contoh",
  phone: '081200000000',
  address: 'Jalan Contoh 1',
  service: 'Cuci setrika kiloan 3 hari',
  sameDay: false,
};

async function call(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url + path, { method, headers, body: body && JSON.stringify(body) });
  return { status: res.status, ...(await res.json()) };
}

test('pesanan tersimpan lalu bisa dilihat dan diubah admin', async () => {
  const created = await call('', { method: 'POST', body: order });
  assert.equal(created.status, 201);
  assert.equal(created.data.status, 'dijemput');
  assert.equal(created.data.customerName, order.customerName);

  const listed = await call('', { token: TOKEN });
  assert.equal(listed.data[0].id, created.data.id);

  const updated = await call(`/${created.data.id}/status`, { method: 'PATCH', body: { status: 'selesai' }, token: TOKEN });
  assert.equal(updated.data.status, 'selesai');
});

test('isian tidak lengkap ditolak dengan rincian per field', async () => {
  const res = await call('', { method: 'POST', body: {} });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.error.fields), ['customerName', 'phone', 'address', 'service']);
});

test('same day ditolak setelah jam 13, termasuk lewat nama layanan', async () => {
  clock = new Date('2026-12-04T13:01:00+07:00');
  const checked = await call('', { method: 'POST', body: { ...order, sameDay: true } });
  const byName = await call('', { method: 'POST', body: { ...order, service: 'Same day kiloan' } });
  assert.equal(checked.error.code, 'SAME_DAY_CLOSED');
  assert.equal(byName.error.code, 'SAME_DAY_CLOSED');

  clock = new Date('2026-12-04T13:00:00+07:00');
  assert.equal((await call('', { method: 'POST', body: { ...order, sameDay: true } })).status, 201);
});

test('endpoint admin menolak tanpa token yang benar', async () => {
  assert.equal((await call('')).status, 401);
  assert.equal((await call('', { token: 'salah' })).status, 401);
});

test('status asing ditolak dan id tidak dikenal 404', async () => {
  const bad = await call('/abc/status', { method: 'PATCH', body: { status: 'hilang' }, token: TOKEN });
  const missing = await call('/abc/status', { method: 'PATCH', body: { status: 'selesai' }, token: TOKEN });
  assert.equal(bad.status, 400);
  assert.equal(missing.status, 404);
});

test('tanpa ADMIN_TOKEN dan tanpa database, akses tertutup', async () => {
  for (const [options, code] of [
    [{ orders: createOrdersRepository(db) }, 'ADMIN_DISABLED'],
    [{ adminToken: TOKEN }, 'DATABASE_UNAVAILABLE'],
  ]) {
    const other = createApp(options).listen(0);
    await new Promise((resolve) => other.once('listening', resolve));
    const res = await fetch(`http://localhost:${other.address().port}/api/v1/orders`);
    assert.equal(res.status, 503);
    assert.equal((await res.json()).error.code, code);
    other.close();
  }
});
