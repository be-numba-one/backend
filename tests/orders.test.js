import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

import { createApp } from '../src/app.js';
import { hashPassword } from '../src/auth/password.js';
import { createAdminsRepository } from '../src/auth/repository.js';
import { createOrdersRepository } from '../src/orders/repository.js';
import { SERVICES } from '../src/orders/services.js';

// PGlite: PostgreSQL yang berjalan di dalam proses tes. Tidak menyentuh Neon.
const JWT_SECRET = 'rahasia-jwt-khusus-pengujian-orders-minimal-32-karakter';
let db;
let server;
let baseUrl;
let url;
let adminToken;
let clock = new Date('2026-12-04T09:00:00+07:00');

before(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));

  const orders = createOrdersRepository(db);
  const admins = createAdminsRepository(db);
  await admins.upsert({
    username: 'admin',
    passwordHash: await hashPassword('password-tes-123'),
  });

  const app = createApp({
    orders,
    admins,
    jwtSecret: JWT_SECRET,
    now: () => clock,
    orderRateLimit: { max: 1000 }, // batas diuji terpisah di tests/rateLimit.test.js
  });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
  url = `${baseUrl}/api/v1/orders`;

  const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'password-tes-123' }),
  });
  const loginBody = await loginRes.json();
  assert.equal(loginRes.status, 200);
  adminToken = loginBody.data.token;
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

test('pesanan tersimpan lalu bisa dilihat dan diubah admin memakai JWT hasil login', async () => {
  const created = await call('', { method: 'POST', body: order });
  assert.equal(created.status, 201);
  assert.equal(created.data.status, 'dijemput');
  assert.equal(created.data.customerName, order.customerName);

  const listed = await call('', { token: adminToken });
  assert.equal(listed.status, 200);
  assert.equal(listed.data[0].id, created.data.id);

  const updated = await call(`/${created.data.id}/status`, {
    method: 'PATCH',
    body: { status: 'selesai' },
    token: adminToken,
  });
  assert.equal(updated.status, 200);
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
  const byName = await call('', { method: 'POST', body: { ...order, service: 'Cuci setrika kiloan same day' } });
  assert.equal(checked.error.code, 'SAME_DAY_CLOSED');
  assert.equal(byName.error.code, 'SAME_DAY_CLOSED');

  clock = new Date('2026-12-04T13:00:00+07:00');
  assert.equal((await call('', { method: 'POST', body: { ...order, sameDay: true } })).status, 201);
});

test('same day lewat API: 07.59 ditolak, 08.00 dan 13.00 diterima, 13.01 ditolak', async () => {
  const cases = [
    ['07:59:00', 422],
    ['08:00:00', 201],
    ['13:00:00', 201],
    ['13:01:00', 422],
  ];
  for (const [time, expectedStatus] of cases) {
    clock = new Date(`2026-12-04T${time}+07:00`);
    const res = await call('', { method: 'POST', body: { ...order, service: 'Cuci setrika kiloan same day' } });
    assert.equal(res.status, expectedStatus, time);
    if (expectedStatus === 422) assert.equal(res.error.code, 'SAME_DAY_CLOSED', time);
  }
  clock = new Date('2026-12-04T09:00:00+07:00');
});

test('same day ditolak pada hari Minggu, pesanan biasa tetap diterima', async () => {
  const sunday = new Date('2026-12-06T09:00:00+07:00');
  const saturday = new Date('2026-12-05T09:00:00+07:00');
  const monday = new Date('2026-12-07T09:00:00+07:00');
  const sameDayOrder = { ...order, service: 'Cuci setrika kiloan same day' };

  clock = sunday;
  const byFlag = await call('', { method: 'POST', body: { ...order, sameDay: true } });
  const byName = await call('', { method: 'POST', body: sameDayOrder });
  assert.equal(byFlag.status, 422);
  assert.equal(byFlag.error.code, 'SAME_DAY_CLOSED');
  assert.equal(byName.error.code, 'SAME_DAY_CLOSED');
  assert.match(byName.error.message, /Senin sampai Sabtu/);
  assert.equal((await call('', { method: 'POST', body: order })).status, 201);

  // Batas hari memakai zona WIB: Minggu 00.30 WIB masih Sabtu 17.30 UTC.
  clock = new Date('2026-12-05T17:30:00Z');
  assert.equal((await call('', { method: 'POST', body: sameDayOrder })).status, 422);

  for (const day of [saturday, monday]) {
    clock = day;
    assert.equal((await call('', { method: 'POST', body: sameDayOrder })).status, 201);
  }
  clock = new Date('2026-12-04T09:00:00+07:00');
});

test('nama layanan di luar katalog ditolak, semua layanan katalog diterima', async () => {
  for (const service of ['Layanan Fiktif', 'Same day kiloan', 'cuci lipat']) {
    const res = await call('', { method: 'POST', body: { ...order, service } });
    assert.equal(res.status, 400, service);
    assert.equal(res.error.code, 'VALIDATION_ERROR');
    assert.match(res.error.fields.service, /Layanan tidak dikenal/);
  }

  // Spasi di ujung dibuang lebih dulu, jadi nama ini tetap valid.
  assert.equal((await call('', { method: 'POST', body: { ...order, service: ' Cuci lipat ' } })).status, 201);

  for (const { name } of SERVICES) {
    const res = await call('', { method: 'POST', body: { ...order, service: name } });
    assert.equal(res.status, 201, name);
    assert.equal(res.data.service, name);
  }
});

test('endpoint admin GET dan PATCH menolak akses tanpa token atau dengan token palsu', async () => {
  const created = await call('', { method: 'POST', body: order });
  assert.equal(created.status, 201);

  const getNoToken = await call('');
  assert.equal(getNoToken.status, 401);
  assert.equal(getNoToken.error.code, 'UNAUTHORIZED');

  const getFakeToken = await call('', { token: 'token.palsu.tidak-valid' });
  assert.equal(getFakeToken.status, 401);
  assert.equal(getFakeToken.error.code, 'UNAUTHORIZED');

  const patchNoToken = await call(`/${created.data.id}/status`, {
    method: 'PATCH',
    body: { status: 'diproses' },
  });
  assert.equal(patchNoToken.status, 401);
  assert.equal(patchNoToken.error.code, 'UNAUTHORIZED');

  const patchFakeToken = await call(`/${created.data.id}/status`, {
    method: 'PATCH',
    body: { status: 'diproses' },
    token: 'token.palsu.tidak-valid',
  });
  assert.equal(patchFakeToken.status, 401);
  assert.equal(patchFakeToken.error.code, 'UNAUTHORIZED');
});

test('catatan opsional disimpan, dan isian yang salah ditolak', async () => {
  clock = new Date('2026-12-04T09:00:00+07:00');
  const withNotes = await call('', { method: 'POST', body: { ...order, notes: '  Pagar hitam  ' } });
  assert.equal(withNotes.data.notes, 'Pagar hitam');
  const without = await call('', { method: 'POST', body: order });
  assert.equal(without.data.notes, '');

  const listed = await call('', { token: adminToken });
  assert.equal(listed.data.find((item) => item.id === withNotes.data.id).notes, 'Pagar hitam');

  for (const notes of [123, 'a'.repeat(501)]) {
    const res = await call('', { method: 'POST', body: { ...order, notes } });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.error.fields), ['notes']);
  }
});

test('schema.sql menambahkan kolom catatan ke tabel lama tanpa menghapus data', async () => {
  const old = new PGlite();
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await old.exec(`CREATE TABLE orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_name text NOT NULL,
    phone text NOT NULL, address text NOT NULL, service text NOT NULL,
    same_day boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'dijemput',
    created_at timestamptz NOT NULL DEFAULT now())`);
  await old.exec(`INSERT INTO orders (customer_name, phone, address, service)
    VALUES ('Lama', '081200000000', 'Jalan Contoh 1', 'Kemeja 3 hari')`);
  await old.exec(schema);
  await old.exec(schema);
  const { rows } = await old.query('SELECT customer_name, notes FROM orders');
  assert.deepEqual(rows, [{ customer_name: 'Lama', notes: '' }]);
  await old.close();
});

test('status asing ditolak dan id tidak dikenal 404', async () => {
  const bad = await call('/abc/status', {
    method: 'PATCH',
    body: { status: 'hilang' },
    token: adminToken,
  });
  const missing = await call('/abc/status', {
    method: 'PATCH',
    body: { status: 'selesai' },
    token: adminToken,
  });
  assert.equal(bad.status, 400);
  assert.equal(missing.status, 404);
});

test('tanpa JWT_SECRET dan tanpa database, akses tertutup', async () => {
  for (const [options, code] of [
    [{ orders: createOrdersRepository(db), jwtSecret: '' }, 'ADMIN_DISABLED'],
    [{ jwtSecret: JWT_SECRET }, 'DATABASE_UNAVAILABLE'],
  ]) {
    const other = createApp(options).listen(0);
    await new Promise((resolve) => other.once('listening', resolve));
    const res = await fetch(`http://localhost:${other.address().port}/api/v1/orders`);
    assert.equal(res.status, 503);
    assert.equal((await res.json()).error.code, code);
    other.close();
  }
});
