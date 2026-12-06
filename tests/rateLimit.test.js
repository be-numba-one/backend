import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

import { createApp, resolveTrustProxy } from '../src/app.js';
import { hashPassword } from '../src/auth/password.js';
import { createAdminsRepository } from '../src/auth/repository.js';
import { createOrdersRepository } from '../src/orders/repository.js';
import {
  DEFAULT_CHAT_MAX_REQUESTS,
  DEFAULT_CHAT_WINDOW_MS,
  DEFAULT_LOGIN_MAX_ATTEMPTS,
  DEFAULT_LOGIN_WINDOW_MS,
  DEFAULT_ORDER_MAX_REQUESTS,
  DEFAULT_ORDER_WINDOW_MS,
  MAX_WINDOW_MS,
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
    app,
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

test('konfigurasi bawaan menetapkan 5 percobaan gagal per 15 menit dengan respons 429 standar', async () => {
  assert.equal(DEFAULT_LOGIN_MAX_ATTEMPTS, 5);
  assert.equal(DEFAULT_LOGIN_WINDOW_MS, 15 * 60 * 1000);
  assert.equal(MAX_WINDOW_MS, 2_147_483_647);

  const { server, baseUrl } = await startServer();
  try {
    // 5 percobaan gagal berturut-turut masih diproses normal -> 401
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const failed = await postLogin(baseUrl, {
        username: 'admin',
        password: 'SalahPassword!',
      });
      assert.equal(failed.status, 401);
      assert.equal(failed.body.success, false);
      assert.equal(failed.body.error.code, 'INVALID_CREDENTIALS');
      assert.equal(failed.headers.get('ratelimit-limit'), '5');
      assert.equal(failed.headers.get('ratelimit-remaining'), String(5 - attempt));
      assert.ok(failed.headers.get('ratelimit-reset'));
      assert.equal(failed.headers.get('x-ratelimit-limit'), null);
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

test('skipSuccessfulRequests: login berhasil berkali-kali tidak memicu 429, sedangkan login gagal memicu 429', async () => {
  const { server, baseUrl } = await startServer({
    loginRateLimit: { max: 2, windowMs: 60_000 },
  });

  try {
    // 5 kali login berhasil berturut-turut (melebihi max: 2) tetap sukses 200
    for (let i = 0; i < 5; i += 1) {
      const ok = await postLogin(baseUrl, {
        username: 'admin',
        password: 'RahasiaAdmin123!',
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.success, true);
    }

    // Login gagal (401) tetap dihitung menuju batas max: 2
    assert.equal(
      (await postLogin(baseUrl, { username: 'admin', password: 'SalahPassword1!' })).status,
      401,
    );
    assert.equal(
      (await postLogin(baseUrl, { username: 'admin', password: 'SalahPassword2!' })).status,
      401,
    );

    const blocked = await postLogin(baseUrl, {
      username: 'admin',
      password: 'SalahPassword3!',
    });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.success, false);
    assert.equal(blocked.body.error.code, 'TOO_MANY_REQUESTS');
  } finally {
    server.close();
  }
});

test('saat bawaan TRUST_PROXY=0, mengganti-ganti X-Forwarded-For tidak dapat mem-bypass rate limit', async () => {
  assert.equal(resolveTrustProxy(undefined, undefined), 0);
  assert.equal(resolveTrustProxy(undefined, ''), 0);
  assert.equal(resolveTrustProxy(undefined, '0'), 0);
  assert.equal(resolveTrustProxy(undefined, '1'), 1);
  assert.equal(resolveTrustProxy(undefined, '2'), 2);
  assert.equal(resolveTrustProxy(undefined, 'true'), true);
  assert.equal(resolveTrustProxy(undefined, 'false'), false);
  assert.equal(resolveTrustProxy(undefined, '-1'), 0);
  assert.equal(resolveTrustProxy(undefined, 'tidak-valid'), 0);

  const prevTrustProxy = process.env.TRUST_PROXY;
  delete process.env.TRUST_PROXY;

  const { app, server, baseUrl } = await startServer({
    loginRateLimit: { max: 2, windowMs: 60_000 },
  });

  try {
    assert.equal(app.get('trust proxy'), 0);

    const attempt1 = await postLogin(
      baseUrl,
      { username: 'admin', password: 'SalahPassword!' },
      { 'X-Forwarded-For': '198.51.100.1' },
    );
    assert.equal(attempt1.status, 401);

    const attempt2 = await postLogin(
      baseUrl,
      { username: 'admin', password: 'SalahPassword!' },
      { 'X-Forwarded-For': '198.51.100.2' },
    );
    assert.equal(attempt2.status, 401);

    // Percobaan ke-3 dengan IP X-Forwarded-For baru tetap ditolak 429 karena TRUST_PROXY=0
    const attempt3 = await postLogin(
      baseUrl,
      { username: 'admin', password: 'SalahPassword!' },
      { 'X-Forwarded-For': '198.51.100.3' },
    );
    assert.equal(attempt3.status, 429);
    assert.equal(attempt3.body.success, false);
    assert.equal(attempt3.body.error.code, 'TOO_MANY_REQUESTS');
  } finally {
    if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrustProxy;
    server.close();
  }
});

test('saat TRUST_PROXY=1 aktif, header X-Forwarded-For dengan IP berbeda dihitung terpisah', async () => {
  const prevTrustProxy = process.env.TRUST_PROXY;
  process.env.TRUST_PROXY = '1';

  const { app, server, baseUrl } = await startServer({
    loginRateLimit: { max: 2, windowMs: 60_000 },
  });

  try {
    assert.equal(app.get('trust proxy'), 1);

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
    if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrustProxy;
    server.close();
  }
});

test('penghitung rate limit terisolasi antar instance createApp dan pulih setelah windowMs habis', async () => {
  const firstApp = await startServer({ loginRateLimit: { max: 2, windowMs: 200 } });
  const secondApp = await startServer({ loginRateLimit: { max: 2, windowMs: 200 } });

  try {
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

test('windowMs di atas 2147483647 atau tidak valid dikembalikan ke bawaan tanpa TimeoutOverflowWarning', async () => {
  const warnings = [];
  const onWarning = (warning) => warnings.push(warning);
  process.on('warning', onWarning);

  const prevWindow = process.env.LOGIN_RATE_LIMIT_WINDOW_MS;

  try {
    for (const invalidWindow of [2_147_483_648, 9_999_999_999, 0, -100, Number.NaN]) {
      const { server, baseUrl } = await startServer({
        loginRateLimit: { windowMs: invalidWindow },
      });
      try {
        const res = await postLogin(baseUrl, {});
        assert.equal(res.status, 400);
        // 900000 ms bawaan = 900 detik pada RateLimit-Policy
        assert.equal(res.headers.get('ratelimit-policy'), '5;w=900');
      } finally {
        server.close();
      }
    }

    process.env.LOGIN_RATE_LIMIT_WINDOW_MS = '2147483648';
    const envOverflowServer = await startServer();
    try {
      const res = await postLogin(envOverflowServer.baseUrl, {});
      assert.equal(res.status, 400);
      assert.equal(res.headers.get('ratelimit-policy'), '5;w=900');
    } finally {
      envOverflowServer.server.close();
    }

    // Nilai tepat pada batas maksimum 2147483647 tetap diterima valid
    const maxValidServer = await startServer({
      loginRateLimit: { windowMs: MAX_WINDOW_MS },
    });
    try {
      const res = await postLogin(maxValidServer.baseUrl, {});
      assert.equal(res.status, 400);
      assert.equal(
        res.headers.get('ratelimit-policy'),
        `5;w=${Math.ceil(MAX_WINDOW_MS / 1000)}`,
      );
    } finally {
      maxValidServer.server.close();
    }

    // Tunggu satu putaran event loop untuk memastikan tidak ada warning asinkron
    await new Promise((resolve) => setImmediate(resolve));
    const overflowWarnings = warnings.filter((w) => w.name === 'TimeoutOverflowWarning');
    assert.equal(overflowWarnings.length, 0);
  } finally {
    process.off('warning', onWarning);
    if (prevWindow === undefined) delete process.env.LOGIN_RATE_LIMIT_WINDOW_MS;
    else process.env.LOGIN_RATE_LIMIT_WINDOW_MS = prevWindow;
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
    assert.equal(first.headers.get('ratelimit-policy'), '1;w=60');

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

async function post(baseUrl, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
}

test('POST /orders dibatasi per IP, GET dan endpoint lain tidak ikut terhitung', async () => {
  const { server, baseUrl } = await startServer({
    orders: createOrdersRepository(db),
    orderRateLimit: { max: 2, windowMs: 60_000 },
  });

  try {
    // Permintaan yang gagal validasi tetap dihitung.
    assert.equal((await post(baseUrl, '/api/v1/orders', {})).status, 400);
    assert.equal((await post(baseUrl, '/api/v1/orders', {})).status, 400);

    const blocked = await post(baseUrl, '/api/v1/orders', {});
    assert.equal(blocked.status, 429);
    assert.deepEqual(blocked.body, {
      success: false,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Terlalu banyak pesanan dari perangkat ini. Silakan coba lagi beberapa saat lagi.',
      },
    });
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);

    // GET (admin) tidak memakai kuota ini, jadi tanpa token tetap 401, bukan 429.
    assert.equal((await fetch(`${baseUrl}/api/v1/orders`)).status, 401);
    // Chat dan login punya penghitung sendiri.
    assert.equal((await post(baseUrl, '/api/v1/chat', { message: 'halo' })).status, 200);
    assert.equal((await postLogin(baseUrl, {})).status, 400);
  } finally {
    server.close();
  }
});

test('POST /chat dibatasi per IP dan penghitungnya terpisah dari pesanan', async () => {
  const { server, baseUrl } = await startServer({
    orders: createOrdersRepository(db),
    chatRateLimit: { max: 2, windowMs: 60_000 },
  });

  try {
    assert.equal((await post(baseUrl, '/api/v1/chat', { message: 'halo' })).status, 200);
    assert.equal((await post(baseUrl, '/api/v1/chat', { message: 'halo' })).status, 200);

    const blocked = await post(baseUrl, '/api/v1/chat', { message: 'halo' });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'TOO_MANY_REQUESTS');
    assert.equal(
      blocked.body.error.message,
      'Terlalu banyak pesan chat. Silakan coba lagi beberapa saat lagi.',
    );

    assert.equal((await post(baseUrl, '/api/v1/orders', {})).status, 400);
  } finally {
    server.close();
  }
});

test('batas pesanan dan chat bawaan, serta variabel environment-nya', async () => {
  assert.equal(DEFAULT_ORDER_MAX_REQUESTS, 10);
  assert.equal(DEFAULT_ORDER_WINDOW_MS, 15 * 60 * 1000);
  assert.equal(DEFAULT_CHAT_MAX_REQUESTS, 30);
  assert.equal(DEFAULT_CHAT_WINDOW_MS, 15 * 60 * 1000);

  const prev = {
    orderMax: process.env.ORDER_RATE_LIMIT_MAX,
    chatMax: process.env.CHAT_RATE_LIMIT_MAX,
  };
  process.env.ORDER_RATE_LIMIT_MAX = '1';
  process.env.CHAT_RATE_LIMIT_MAX = '1';

  const { server, baseUrl } = await startServer({ orders: createOrdersRepository(db) });
  try {
    const order = await post(baseUrl, '/api/v1/orders', {});
    assert.equal(order.headers.get('ratelimit-limit'), '1');
    assert.equal((await post(baseUrl, '/api/v1/orders', {})).status, 429);

    const chat = await post(baseUrl, '/api/v1/chat', { message: 'halo' });
    assert.equal(chat.headers.get('ratelimit-limit'), '1');
    assert.equal((await post(baseUrl, '/api/v1/chat', { message: 'halo' })).status, 429);
  } finally {
    for (const [key, name] of [
      ['orderMax', 'ORDER_RATE_LIMIT_MAX'],
      ['chatMax', 'CHAT_RATE_LIMIT_MAX'],
    ]) {
      if (prev[key] === undefined) delete process.env[name];
      else process.env[name] = prev[key];
    }
    server.close();
  }

  // Tanpa variabel environment, bawaan 10 dan 30 dipakai.
  const defaults = await startServer({ orders: createOrdersRepository(db) });
  try {
    assert.equal(
      (await post(defaults.baseUrl, '/api/v1/orders', {})).headers.get('ratelimit-limit'),
      '10',
    );
    assert.equal(
      (await post(defaults.baseUrl, '/api/v1/chat', { message: 'halo' })).headers.get('ratelimit-limit'),
      '30',
    );
  } finally {
    defaults.server.close();
  }
});
