import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createApp } from '../src/app.js';
import { parseAllowedOrigins } from '../src/middleware/allowedOrigins.js';

test('parseAllowedOrigins: koma, spasi, garis miring akhir, dan kosong', () => {
  assert.deepEqual(parseAllowedOrigins('https://a.example, https://b.example/'), ['https://a.example', 'https://b.example']);
  assert.deepEqual(parseAllowedOrigins(' https://a.example/// ,, '), ['https://a.example']);
  assert.deepEqual(parseAllowedOrigins(undefined), ['http://localhost:5173']);
  assert.deepEqual(parseAllowedOrigins('  '), ['http://localhost:5173']);
});

test('CORS hanya mengizinkan origin yang terdaftar, termasuk bila ada beberapa', async () => {
  const server = createApp({ frontendOrigin: 'https://cinta.labpsiug.my.id, https://cinta-laundry.netlify.app/' }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const url = `http://localhost:${server.address().port}/health`;
    const allow = async (origin) => (await fetch(url, { headers: { Origin: origin } })).headers.get('access-control-allow-origin');

    assert.equal(await allow('https://cinta.labpsiug.my.id'), 'https://cinta.labpsiug.my.id');
    assert.equal(await allow('https://cinta-laundry.netlify.app'), 'https://cinta-laundry.netlify.app');
    assert.equal(await allow('https://jahat.example'), null);
    assert.equal(await allow('https://cinta.labpsiug.my.id.jahat.example'), null);
  } finally {
    server.close();
  }
});
