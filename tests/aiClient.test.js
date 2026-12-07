import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';

import { createAiChat, normalizeAiResult } from '../src/chat/aiClient.js';

// Server palsu yang meniru layanan AI (FastAPI). Tidak ada kunci atau layanan sungguhan.
const API_KEY = 'kunci-palsu-khusus-pengujian';
let server;
let baseUrl;
let received;
let reply;

before(async () => {
  server = createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      received = { method: req.method, url: req.url, headers: req.headers, body: raw };
      const { status = 200, body, delayMs = 0, rawBody } = reply;
      setTimeout(() => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(rawBody ?? JSON.stringify(body));
      }, delayMs);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.closeAllConnections?.();
  server.close();
});

const goodBody = { intent: 'harga', confidence: 0.9985, action: 'answer', answer: 'Mulai dari Rp6.000/kg.' };

test('mengirim POST /chat dengan X-API-Key dan isi pesan, lalu mengembalikan hasil', async () => {
  reply = { body: goodBody };
  const result = await createAiChat({ baseUrl, apiKey: API_KEY })('berapa harga cuci kiloan?');

  assert.equal(received.method, 'POST');
  assert.equal(received.url, '/chat');
  assert.equal(received.headers['x-api-key'], API_KEY);
  assert.match(received.headers['content-type'], /application\/json/);
  assert.deepEqual(JSON.parse(received.body), { message: 'berapa harga cuci kiloan?' });
  assert.deepEqual(result, goodBody);
});

test('garis miring di akhir alamat layanan tidak menggandakan path', async () => {
  reply = { body: goodBody };
  await createAiChat({ baseUrl: `${baseUrl}///`, apiKey: API_KEY })('halo');
  assert.equal(received.url, '/chat');
});

test('tanpa apiKey, header X-API-Key tidak dikirim', async () => {
  reply = { body: goodBody };
  await createAiChat({ baseUrl })('halo');
  assert.equal(received.headers['x-api-key'], undefined);
});

test('status bukan 2xx dilempar tanpa membocorkan kunci atau isi pesan', async () => {
  reply = { status: 401, body: { detail: 'Invalid API key' } };
  await assert.rejects(
    createAiChat({ baseUrl, apiKey: API_KEY })('nomor saya 081234567890'),
    (error) => {
      assert.match(error.message, /status 401/);
      assert.ok(!error.message.includes(API_KEY));
      assert.ok(!error.message.includes('081234567890'));
      return true;
    },
  );
});

test('balasan yang bukan JSON atau tidak lengkap dilempar sebagai galat', async () => {
  reply = { rawBody: '<html>bad gateway</html>' };
  await assert.rejects(createAiChat({ baseUrl })('halo'), /bukan JSON/);

  for (const broken of [
    {},
    { ...goodBody, answer: '   ' },
    { ...goodBody, intent: '' },
    { ...goodBody, confidence: '0.9' },
    null,
  ]) {
    reply = { body: broken };
    await assert.rejects(createAiChat({ baseUrl })('halo'), Error, JSON.stringify(broken));
  }
});

test('layanan yang terlalu lambat dibatalkan sesuai timeoutMs', async () => {
  reply = { body: goodBody, delayMs: 400 };
  const started = Date.now();
  await assert.rejects(createAiChat({ baseUrl, timeoutMs: 100 })('halo'), /tidak menjawab dalam 100 ms/);
  assert.ok(Date.now() - started < 350, 'harus berhenti jauh sebelum server menjawab');
});

test('layanan yang tidak terjangkau dilempar sebagai galat jaringan', async () => {
  // Port 1 pada localhost tidak ada yang mendengarkan.
  await assert.rejects(createAiChat({ baseUrl: 'http://127.0.0.1:1', apiKey: API_KEY })('halo'), (error) => {
    assert.match(error.message, /tidak terjangkau/);
    assert.ok(!error.message.includes(API_KEY));
    return true;
  });
});

test('normalizeAiResult: aksi di luar kontrak menjadi escalate_admin, confidence dijepit ke 0..1', () => {
  const odd = normalizeAiResult({ intent: 'tanya_layanan', confidence: 7, action: 'hapus_semua', answer: ' Hai ' });
  assert.deepEqual(odd, { intent: 'tanya_layanan', confidence: 1, action: 'escalate_admin', answer: 'Hai' });
  assert.equal(normalizeAiResult({ ...goodBody, confidence: -2 }).confidence, 0);
});

test('normalizeAiResult: jawaban terlalu panjang dipotong 2000 karakter', () => {
  assert.equal(normalizeAiResult({ ...goodBody, answer: 'a'.repeat(5000) }).answer.length, 2000);
});
