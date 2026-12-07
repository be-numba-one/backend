import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseLogin } from '../src/auth/rules.js';
import { parseOrder } from '../src/orders/rules.js';

// Skema Zod harus menghasilkan kontrak error yang sama persis dengan validasi tulisan tangan sebelumnya.
const valid = { customerName: ' Budi ', phone: '081234567890', address: 'Jl. Mawar 1', service: 'Cuci lipat' };

test('pesanan valid dibersihkan: teks di-trim, catatan kosong, sameDay mengikuti layanan', () => {
  assert.deepEqual(parseOrder(valid), {
    value: { customerName: 'Budi', phone: '081234567890', address: 'Jl. Mawar 1', service: 'Cuci lipat', notes: '', sameDay: false },
  });
  assert.equal(parseOrder({ ...valid, service: 'Cuci setrika kiloan same day' }).value.sameDay, true);
  assert.equal(parseOrder({ ...valid, sameDay: true }).value.sameDay, true);
  assert.equal(parseOrder({ ...valid, notes: null }).value.notes, '');
});

test('body kosong atau bukan objek: semua field wajib melapor "Wajib diisi."', () => {
  const all = { customerName: 'Wajib diisi.', phone: 'Wajib diisi.', address: 'Wajib diisi.', service: 'Wajib diisi.' };
  for (const body of [undefined, null, [], 'teks', 7, {}]) assert.deepEqual(parseOrder(body), { errors: all });
});

test('pesan error pesanan per aturan', () => {
  const err = (patch) => parseOrder({ ...valid, ...patch }).errors;
  assert.deepEqual(err({ customerName: 'a'.repeat(101) }), { customerName: 'Maksimal 100 karakter.' });
  assert.deepEqual(err({ phone: '0812' }), { phone: 'Nomor HP tidak valid.' });
  assert.deepEqual(err({ phone: 12345 }), { phone: 'Wajib diisi.' });
  assert.deepEqual(err({ service: 'Layanan ngawur' }), { service: 'Layanan tidak dikenal. Pilih salah satu layanan yang tersedia.' });
  assert.deepEqual(err({ sameDay: 'true' }), { sameDay: 'Harus true atau false.' });
  assert.deepEqual(err({ sameDay: null }), { sameDay: 'Harus true atau false.' });
  assert.deepEqual(err({ notes: 5 }), { notes: 'Harus berupa teks.' });
  assert.deepEqual(err({ notes: 'n'.repeat(501) }), { notes: 'Maksimal 500 karakter.' });
});

test('isian wajib yang kosong tidak ikut dinilai format atau katalognya', () => {
  assert.deepEqual(parseOrder({ ...valid, phone: '   ', service: '' }).errors, { phone: 'Wajib diisi.', service: 'Wajib diisi.' });
});

test('login: trim username, sandi tidak di-trim, batas 72 byte', () => {
  assert.deepEqual(parseLogin({ username: ' admin ', password: ' sandi ' }), { value: { username: 'admin', password: ' sandi ' } });
  assert.deepEqual(parseLogin({}), { errors: { username: 'Wajib diisi.', password: 'Wajib diisi.' } });
  assert.deepEqual(parseLogin({ username: 'a', password: '   ' }), { errors: { password: 'Wajib diisi.' } });
  assert.deepEqual(parseLogin({ username: 'a'.repeat(101), password: 'x' }), { errors: { username: 'Maksimal 100 karakter.' } });
  assert.deepEqual(parseLogin({ username: 'a', password: 'é'.repeat(37) }), { errors: { password: 'Maksimal 72 karakter.' } });
  assert.ok(parseLogin({ username: 'a', password: 'x'.repeat(72) }).value);
});
