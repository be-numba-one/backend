import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

import { createApp } from '../src/app.js';
import { withFallback } from '../src/chat/aiChat.js';
import { createChatLogsRepository } from '../src/chat/repository.js';

// PGlite: PostgreSQL di dalam proses tes. Tidak menyentuh Neon.
let db;
let chatLogs;

before(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  chatLogs = createChatLogsRepository(db);
});

beforeEach(async () => {
  await db.exec('DELETE FROM chat_logs');
});

after(async () => {
  await db.close();
});

const aiResult = { intent: 'harga', confidence: 0.99, action: 'answer', answer: 'Mulai dari Rp6.000/kg.' };

async function send(message, options) {
  const server = createApp({ chatRateLimit: { max: 1000 }, ...options }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api/v1/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    return { status: res.status, ...(await res.json()) };
  } finally {
    server.close();
  }
}

async function rows() {
  return (await db.query('SELECT * FROM chat_logs ORDER BY created_at')).rows;
}

test('hasil chat disimpan lengkap dengan sumber, dan balasan ke pelanggan tidak memuat source', async () => {
  const res = await send('berapa harga cuci kiloan?', { chat: async () => ({ ...aiResult, source: 'ai' }), chatLogs });

  assert.equal(res.status, 200);
  assert.deepEqual(res.data, aiResult);
  const [row] = await rows();
  assert.equal(row.message, 'berapa harga cuci kiloan?');
  assert.equal(row.intent, 'harga');
  assert.ok(Math.abs(row.confidence - 0.99) < 1e-6);
  assert.equal(row.action, 'answer');
  assert.equal(row.answer, aiResult.answer);
  assert.equal(row.source, 'ai');
  assert.equal((await rows()).length, 1);
});

test('tanpa tanda source, riwayat bersumber mock (jawaban tiruan bawaan)', async () => {
  await send('saya mau pesan jemput', { chatLogs });
  const [row] = await rows();
  assert.equal(row.source, 'mock');
  assert.equal(row.intent, 'pemesanan');
});

test('logChatMessages=false menyimpan hasil tanpa teks pesan pelanggan', async () => {
  await send('nomor saya 081234567890', {
    chat: async () => ({ ...aiResult, source: 'ai' }),
    chatLogs,
    logChatMessages: false,
  });
  const [row] = await rows();
  assert.equal(row.message, null);
  assert.equal(row.intent, 'harga');
});

test('layanan AI gagal: 503 AI_UNAVAILABLE dan tidak ada baris riwayat', async () => {
  const res = await send('halo', {
    chat: async () => {
      throw new Error('simulasi mati');
    },
    chatLogs,
  });
  assert.equal(res.status, 503);
  assert.equal(res.error.code, 'AI_UNAVAILABLE');
  assert.equal((await rows()).length, 0);
});

test('riwayat gagal disimpan (database bermasalah): pelanggan tetap menerima jawaban', async () => {
  const brokenLogs = {
    record: async () => {
      throw new Error('simulasi tabel hilang');
    },
  };
  const res = await send('halo', { chat: async () => aiResult, chatLogs: brokenLogs });
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, aiResult);
});

test('AI gagal lalu jawaban cadangan dipakai: pelanggan terlayani, riwayat mencatat source mock', async () => {
  const fallback = async () => ({ ...aiResult, answer: 'jawaban tiruan', source: 'mock' });
  const chat = withFallback(
    async () => {
      throw new Error('AI mati');
    },
    fallback,
  );
  const res = await send('halo', { chat, chatLogs });
  assert.equal(res.status, 200);
  assert.equal(res.data.answer, 'jawaban tiruan');
  assert.equal('source' in res.data, false);
  assert.equal((await rows())[0].source, 'mock');
});

test('tanpa chatLogs (tanpa database), chat tetap berjalan', async () => {
  const res = await send('halo', { chat: async () => aiResult });
  assert.equal(res.status, 200);
});

test('baris riwayat menolak sumber di luar ai dan mock', async () => {
  await assert.rejects(
    chatLogs.record({ ...aiResult, message: 'halo', source: 'lain' }),
    /chat_logs_source_check|violates check constraint/,
  );
});
