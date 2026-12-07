import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { createApp } from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = createApp({ trustProxy: 1 }).listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => server.close());

test('respons membawa header keamanan dan tidak membocorkan Express', async () => {
  for (const path of ['/health', '/tidak-ada', '/api/v1/orders']) {
    const res = await fetch(`${baseUrl}${path}`);
    assert.equal(res.headers.get('x-powered-by'), null, path);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff', path);
    assert.equal(res.headers.get('x-frame-options'), 'DENY', path);
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer', path);
    assert.equal(res.headers.get('cache-control'), 'no-store', path);
    assert.match(res.headers.get('content-security-policy'), /default-src 'none'/, path);
  }
});

test('HSTS hanya dikirim lewat HTTPS (X-Forwarded-Proto dari proxy tepercaya)', async () => {
  const plain = await fetch(`${baseUrl}/health`);
  assert.equal(plain.headers.get('strict-transport-security'), null);

  const secure = await fetch(`${baseUrl}/health`, { headers: { 'X-Forwarded-Proto': 'https' } });
  assert.match(secure.headers.get('strict-transport-security'), /max-age=\d+/);
});

test('preflight CORS tetap berfungsi dan tidak diblokir header keamanan', async () => {
  const res = await fetch(`${baseUrl}/api/v1/orders`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(res.status, 204);
  assert.ok(res.headers.get('access-control-allow-origin'));
  assert.equal(res.headers.get('cross-origin-resource-policy'), null);
});
