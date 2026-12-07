import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAiChat, withFallback } from '../src/chat/aiChat.js';

// Fetch palsu yang merekam argumen panggilannya.
function fakeFetch(response) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return response;
  };
  return { calls, fetchImpl };
}

function okResponse(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

test('AI chat memetakan hasil dan mengirim pesan dengan header kunci', async () => {
  const { calls, fetchImpl } = fakeFetch(okResponse({
    intent: 'pemesanan',
    confidence: 0.9,
    action: 'open_order_form',
    answer: 'Silakan isi form pesanan.',
  }));
  const chat = createAiChat({ baseUrl: 'http://127.0.0.1:8000', apiKey: 'kunci-uji', fetchImpl });

  const result = await chat('saya mau pesan jemput');

  assert.deepEqual(result, {
    intent: 'pemesanan',
    confidence: 0.9,
    action: 'open_order_form',
    answer: 'Silakan isi form pesanan.',
  });
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith('/chat'));
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['X-API-Key'], 'kunci-uji');
  assert.equal(calls[0].options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].options.body), { message: 'saya mau pesan jemput' });
});

test('baseUrl dengan trailing slash tidak membuat double slash', async () => {
  const { calls, fetchImpl } = fakeFetch(okResponse({ answer: 'halo' }));
  const chat = createAiChat({ baseUrl: 'http://127.0.0.1:8000/', apiKey: 'kunci-uji', fetchImpl });

  await chat('halo');

  assert.equal(calls[0].url, 'http://127.0.0.1:8000/chat');
});

test('respons AI service yang tidak ok membuat chat throw', async () => {
  const { fetchImpl } = fakeFetch({ ok: false, status: 503, json: async () => ({}) });
  const chat = createAiChat({ baseUrl: 'http://127.0.0.1:8000', apiKey: 'kunci-uji', fetchImpl });

  await assert.rejects(() => chat('halo'), /503/);
});

test('payload tanpa answer membuat chat throw', async () => {
  const { fetchImpl } = fakeFetch(okResponse({ intent: 'layanan', action: 'answer' }));
  const chat = createAiChat({ baseUrl: 'http://127.0.0.1:8000', apiKey: 'kunci-uji', fetchImpl });

  await assert.rejects(() => chat('halo'));
});

test('baseUrl atau apiKey kosong membuat chat throw tanpa memanggil fetch', async () => {
  const { calls, fetchImpl } = fakeFetch(okResponse({ answer: 'halo' }));

  for (const config of [
    { baseUrl: '', apiKey: 'kunci-uji' },
    { baseUrl: 'http://127.0.0.1:8000', apiKey: '' },
    { baseUrl: undefined, apiKey: undefined },
  ]) {
    const chat = createAiChat({ ...config, fetchImpl });
    await assert.rejects(() => chat('halo'));
  }

  assert.equal(calls.length, 0);
});

test('withFallback memakai fallback dan memanggil onError bila primary gagal', async () => {
  const errors = [];
  let fallbackCalls = 0;
  const chat = withFallback(
    async () => { throw new Error('AI mati'); },
    async (message) => { fallbackCalls += 1; return { answer: `cadangan: ${message}` }; },
    (error) => errors.push(error),
  );

  const result = await chat('halo');

  assert.deepEqual(result, { answer: 'cadangan: halo' });
  assert.equal(fallbackCalls, 1);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].message, 'AI mati');
});

test('withFallback memakai hasil primary dan tidak memanggil fallback bila sukses', async () => {
  let fallbackCalls = 0;
  const chat = withFallback(
    async () => ({ answer: 'dari AI' }),
    async () => { fallbackCalls += 1; return { answer: 'cadangan' }; },
  );

  const result = await chat('halo');

  assert.deepEqual(result, { answer: 'dari AI' });
  assert.equal(fallbackCalls, 0);
});

test('aksi di luar kontrak menjadi escalate_admin dan confidence dijepit ke 0..1', async () => {
  const { fetchImpl } = fakeFetch(okResponse({ answer: 'halo', intent: 'layanan', action: 'hapus_semua', confidence: 7 }));
  const chat = createAiChat({ baseUrl: 'http://127.0.0.1:8000', apiKey: 'kunci-uji', fetchImpl });
  const result = await chat('halo');

  assert.equal(result.action, 'escalate_admin');
  assert.equal(result.confidence, 1);
});
