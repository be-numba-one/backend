import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { createApp } from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  // Port 0: sistem memilih port kosong, jadi tidak bentrok dengan server dev.
  await new Promise((resolve) => {
    server = createApp().listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => server.close());

test('GET /health mengembalikan status ok', async () => {
  const res = await fetch(`${baseUrl}/health`);

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { success: true, data: { status: 'ok' } });
});

test('route yang tidak ada mengembalikan 404', async () => {
  const res = await fetch(`${baseUrl}/tidak-ada`);

  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'NOT_FOUND');
});

test('JSON rusak mengembalikan 400', async () => {
  const res = await fetch(`${baseUrl}/health`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{rusak',
  });

  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'BAD_REQUEST');
});
