import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createApp } from '../src/app.js';

async function send(body, options) {
  const server = createApp(options).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api/v1/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: res.status, ...(await res.json()) };
  } finally {
    server.close();
  }
}

test('pesan pemesanan mengarahkan ke form', async () => {
  const res = await send({ message: 'saya mau pesan jemput' });
  assert.equal(res.status, 200);
  assert.equal(res.data.intent, 'pemesanan');
  assert.equal(res.data.action, 'open_order_form');
});

test('komplain diteruskan ke admin', async () => {
  const res = await send({ message: 'baju saya luntur' });
  assert.equal(res.data.action, 'escalate_admin');
});

test('pesan kosong, bukan teks, atau terlalu panjang ditolak', async () => {
  for (const message of ['   ', 123, 'a'.repeat(501)]) {
    assert.equal((await send({ message })).status, 400);
  }
});

test('layanan chat yang gagal dibalas AI_UNAVAILABLE', async () => {
  const chat = async () => {
    throw new Error('simulasi mati');
  };
  const res = await send({ message: 'halo' }, { chat });
  assert.equal(res.status, 503);
  assert.equal(res.error.code, 'AI_UNAVAILABLE');
});
