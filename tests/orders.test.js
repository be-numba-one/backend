import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

import { createApp } from '../src/app.js';
import { hashPassword } from '../src/auth/password.js';
import { createAdminsRepository } from '../src/auth/repository.js';
import { createOrdersRepository } from '../src/orders/repository.js';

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

  const app = createApp({ orders, admins, jwtSecret: JWT_SECRET, now: () => clock });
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
  const byName = await call('', { method: 'POST', body: { ...order, service: 'Same day kiloan' } });
  assert.equal(checked.error.code, 'SAME_DAY_CLOSED');
  assert.equal(byName.error.code, 'SAME_DAY_CLOSED');

  clock = new Date('2026-12-04T13:00:00+07:00');
  assert.equal((await call('', { method: 'POST', body: { ...order, sameDay: true } })).status, 201);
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
