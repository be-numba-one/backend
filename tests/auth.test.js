import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import jwt from 'jsonwebtoken';

import { createApp } from '../src/app.js';
import { BCRYPT_COST, hashPassword } from '../src/auth/password.js';
import { createAdminsRepository } from '../src/auth/repository.js';
import { createOrdersRepository } from '../src/orders/repository.js';

const TEST_JWT_SECRET = 'rahasia-jwt-khusus-pengujian-auth-minimal-32-karakter';
let db;
let admins;
let server;
let baseUrl;
let prevJwtSecret;

before(async () => {
  prevJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_JWT_SECRET;

  db = new PGlite();
  await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));

  admins = createAdminsRepository(db);
  const orders = createOrdersRepository(db);

  await admins.upsert({
    username: 'admin',
    passwordHash: await hashPassword('RahasiaAdmin123!'),
  });

  // Sengaja tidak mengoper jwtSecret agar memakai process.env.JWT_SECRET seperti di server nyata.
  // Batas percobaan login dinaikkan di suite ini karena menguji >5 skenario login pada satu server.
  const app = createApp({ orders, admins, loginRateLimit: { max: 50 } });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
});

after(async () => {
  if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = prevJwtSecret;

  server.close();
  await db.close();
});

async function login(body) {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
}

test('hashPassword memakai standar bcrypt cost factor 12', async () => {
  assert.equal(BCRYPT_COST, 12);
  const hash = await hashPassword('ContohPassword123!');
  assert.match(hash, /^\$2[ab]\$12\$/);
});

test('POST /api/v1/auth/login valid mengembalikan 200 dan JWT 24h', async () => {
  const res = await login({ username: 'admin', password: 'RahasiaAdmin123!' });
  assert.equal(res.status, 200);
  assert.equal(res.success, true);
  assert.equal(typeof res.data?.token, 'string');

  const payload = jwt.verify(res.data.token, TEST_JWT_SECRET);
  assert.equal(payload.username, 'admin');
  assert.equal(payload.role, 'admin');
  assert.ok(payload.sub);
  assert.equal(payload.exp - payload.iat, 24 * 60 * 60);
});

test('POST /api/v1/auth/login menolak password salah dan username tidak dikenal dengan 401', async () => {
  const wrongPass = await login({ username: 'admin', password: 'SalahPassword123!' });
  assert.equal(wrongPass.status, 401);
  assert.equal(wrongPass.success, false);
  assert.equal(wrongPass.error.code, 'INVALID_CREDENTIALS');

  const unknownUser = await login({ username: 'tidak-terdaftar', password: 'RahasiaAdmin123!' });
  assert.equal(unknownUser.status, 401);
  assert.equal(unknownUser.success, false);
  assert.equal(unknownUser.error.code, 'INVALID_CREDENTIALS');
});

test('POST /api/v1/auth/login menolak input kosong atau tidak valid dengan 400 VALIDATION_ERROR', async () => {
  for (const payload of [
    {},
    { username: '', password: '' },
    { username: '   ', password: '   ' },
    { username: 'admin' },
    { password: 'RahasiaAdmin123!' },
    { username: 123, password: true },
  ]) {
    const res = await login(payload);
    assert.equal(res.status, 400);
    assert.equal(res.success, false);
    assert.equal(res.error.code, 'VALIDATION_ERROR');
  }
});

test('requireAdmin menolak token kedaluwarsa atau role bukan admin dengan 401 UNAUTHORIZED', async () => {
  const expiredToken = jwt.sign(
    { sub: '11111111-1111-1111-1111-111111111111', username: 'admin', role: 'admin' },
    TEST_JWT_SECRET,
    { expiresIn: -10 },
  );
  const nonAdminToken = jwt.sign(
    { sub: '11111111-1111-1111-1111-111111111111', username: 'pelanggan', role: 'user' },
    TEST_JWT_SECRET,
    { expiresIn: '1h' },
  );

  for (const token of [expiredToken, nonAdminToken]) {
    const res = await fetch(`${baseUrl}/api/v1/orders`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.error.code, 'UNAUTHORIZED');
  }
});

test('admins.upsert bersifat idempoten saat memperbarui password admin', async () => {
  await admins.upsert({
    username: 'admin-kedua',
    passwordHash: await hashPassword('PasswordLama123!'),
  });
  await admins.upsert({
    username: 'admin-kedua',
    passwordHash: await hashPassword('PasswordBaru456!'),
  });

  const oldLogin = await login({ username: 'admin-kedua', password: 'PasswordLama123!' });
  assert.equal(oldLogin.status, 401);

  const newLogin = await login({ username: 'admin-kedua', password: 'PasswordBaru456!' });
  assert.equal(newLogin.status, 200);
});

test('JWT_SECRET kurang dari 32 karakter dianggap tidak dikonfigurasi', async () => {
  for (const jwtSecret of ['x', 'a'.repeat(31), `  ${'a'.repeat(31)}  `]) {
    const other = createApp({ orders: createOrdersRepository(db), admins, jwtSecret }).listen(0);
    await new Promise((resolve) => other.once('listening', resolve));
    const url = `http://localhost:${other.address().port}/api/v1`;

    const loginRes = await fetch(`${url}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'RahasiaAdmin123!' }),
    });
    const listRes = await fetch(`${url}/orders`, {
      headers: { Authorization: `Bearer ${jwt.sign({ sub: '1', role: 'admin' }, jwtSecret)}` },
    });

    for (const res of [loginRes, listRes]) {
      assert.equal(res.status, 503);
      assert.equal((await res.json()).error.code, 'ADMIN_DISABLED');
    }
    other.close();
  }
});
