import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

import { createApp } from '../src/app.js';
import { hashPassword } from '../src/auth/password.js';
import { createAdminsRepository } from '../src/auth/repository.js';
import {
  DEFAULT_LOGIN_MAX_ATTEMPTS,
  DEFAULT_LOGIN_WINDOW_MS,
} from '../src/middleware/rateLimit.js';

const TEST_JWT_SECRET = 'rahasia-jwt-khusus-pengujian-rate-limit-minimal-32-karakter';
let db;
let admins;

before(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));

  admins = createAdminsRepository(db);
  await admins.upsert({
    username: 'admin',
    passwordHash: await hashPassword('RahasiaAdmin123!'),
  });
});

after(async () => {
  await db.close();
});

async function startServer(options = {}) {
  const app = createApp({ admins, jwtSecret: TEST_JWT_SECRET, ...options });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return {
    server,
    baseUrl: `http://localhost:${server.address().port}`,
  };
}

async function postLogin(baseUrl, body, extraHeaders = {}) {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: JSON.stringify(body),
  });
  return {
    status: res.status,
    headers: res.headers,
    body: await res.json(),
  };
}

test('konfigurasi bawaan menetapkan 5 percobaan per 15 menit dengan respons 429 standar', async () => {
  assert.equal(DEFAULT_LOGIN_MAX_ATTEMPTS, 5);
  assert.equal(DEFAULT_LOGIN_WINDOW_MS, 15 * 60 * 1000);

  const { server, baseUrl } = await startServer();
  try {
    // Percobaan ke-1 (valid) diproses normal -> 200 OK
    const first = await postLogin(baseUrl, {
      username: 'admin',
      password: 'RahasiaAdmin123!',
    });
    assert.equal(first.status, 200);
    assert.equal(first.body.success, true);
    assert.equal(first.headers.get('ratelimit-limit'), '5');
    assert.equal(first.headers.get('ratelimit-remaining'), '4');
    assert.ok(first.headers.get('ratelimit-reset'));
    assert.equal(first.headers.get('x-ratelimit-limit'), null);

    // Percobaan ke-2 s.d. ke-5 (salah password) masih diproses normal -> 401
    for (let attempt = 2; attempt <= 5; attempt += 1) {
      const failed = await postLogin(baseUrl, {
        username: 'admin',
        password: 'SalahPassword!',
      });
      assert.equal(failed.status, 401);
      assert.equal(failed.body.success, false);
      assert.equal(failed.body.error.code, 'INVALID_CREDENTIALS');
      assert.equal(failed.headers.get('ratelimit-remaining'), String(5 - attempt));
    }

    // Percobaan ke-6 langsung ditolak dengan 429 TOO_MANY_REQUESTS (bahkan dengan password benar)
    const blocked = await postLogin(baseUrl, {
      username: 'admin',
      password: 'RahasiaAdmin123!',
    });
    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.body, {
      success: false,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat lagi.',
      },
    });
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);

    // Endpoint lain tidak ikut terblokir oleh rate limit login
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);

    const chatRes = await fetch(`${baseUrl}/api/v1/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'halo' }),
    });
    assert.equal(chatRes.status, 200);
  } finally {
    server.close();
  }
});

test('penghitung rate limit terisolasi antar instance createApp dan pulih setelah windowMs habis', async () => {
  const firstApp = await startServer({ loginRateLimit: { max: 2, windowMs: 200 } });
  const secondApp = await startServer({ loginRateLimit: { max: 2, windowMs: 200 } });

  try {
    // Habiskan kuota di server pertama memakai payload tidak valid yang cepat (400)
    assert.equal((await postLogin(firstApp.baseUrl, {})).status, 400);
    assert.equal((await postLogin(firstApp.baseUrl, {})).status, 400);
    const blockedFirst = await postLogin(firstApp.baseUrl, {});
    assert.equal(blockedFirst.status, 429);
    assert.equal(blockedFirst.body.error.code, 'TOO_MANY_REQUESTS');

    // Server kedua memiliki penghitung bersih dan tidak terpengaruh
    const okSecond = await postLogin(secondApp.baseUrl, {
      username: 'admin',
      password: 'RahasiaAdmin123!',
    });
    assert.equal(okSecond.status, 200);
    assert.equal(okSecond.body.success, true);

    // Setelah jendela waktu berlalu, server pertama kembali menerima percobaan login
    await new Promise((resolve) => setTimeout(resolve, 250));
    const recoveredFirst = await postLogin(firstApp.baseUrl, {
      username: 'admin',
      password: 'RahasiaAdmin123!',
    });
    assert.equal(recoveredFirst.status, 200);
    assert.equal(recoveredFirst.body.success, true);
  } finally {
    firstApp.server.close();
    secondApp.server.close();
  }
});

test('trust proxy memisahkan perhitungan rate limit berdasarkan IP klien pada X-Forwarded-For', async () => {
  const { server, baseUrl } = await startServer({
    loginRateLimit: { max: 2, windowMs: 60_000 },
  });

  try {
    const ipPenyerang = { 'X-Forwarded-For': '203.0.113.10' };
    const ipAdminSah = { 'X-Forwarded-For': '198.51.100.25' };

    assert.equal((await postLogin(baseUrl, {}, ipPenyerang)).status, 400);
    assert.equal((await postLogin(baseUrl, {}, ipPenyerang)).status, 400);

    const blockedAttacker = await postLogin(baseUrl, {}, ipPenyerang);
    assert.equal(blockedAttacker.status, 429);
    assert.equal(blockedAttacker.body.error.code, 'TOO_MANY_REQUESTS');

    const legitimateAdmin = await postLogin(
      baseUrl,
      { username: 'admin', password: 'RahasiaAdmin123!' },
      ipAdminSah,
    );
    assert.equal(legitimateAdmin.status, 200);
    assert.equal(legitimateAdmin.body.success, true);
  } finally {
    server.close();
  }
});

test('variabel environment LOGIN_RATE_LIMIT_MAX dan LOGIN_RATE_LIMIT_WINDOW_MS terbaca bila opsi tidak dioper', async () => {
  const prevMax = process.env.LOGIN_RATE_LIMIT_MAX;
  const prevWindow = process.env.LOGIN_RATE_LIMIT_WINDOW_MS;
  process.env.LOGIN_RATE_LIMIT_MAX = '1';
  process.env.LOGIN_RATE_LIMIT_WINDOW_MS = '60000';

  const { server, baseUrl } = await startServer();
  try {
    const first = await postLogin(baseUrl, {});
    assert.equal(first.status, 400);
    assert.equal(first.headers.get('ratelimit-limit'), '1');

    const second = await postLogin(baseUrl, {});
    assert.equal(second.status, 429);
    assert.equal(second.body.error.code, 'TOO_MANY_REQUESTS');
  } finally {
    if (prevMax === undefined) delete process.env.LOGIN_RATE_LIMIT_MAX;
    else process.env.LOGIN_RATE_LIMIT_MAX = prevMax;

    if (prevWindow === undefined) delete process.env.LOGIN_RATE_LIMIT_WINDOW_MS;
    else process.env.LOGIN_RATE_LIMIT_WINDOW_MS = prevWindow;

    server.close();
  }
});
