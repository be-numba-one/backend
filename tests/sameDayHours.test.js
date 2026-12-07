import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSameDayOpen } from '../src/orders/rules.js';

// Bukti uji aturan jam same day: Senin sampai Sabtu, 08.00 sampai 13.00 WIB.
// Batas dihitung per menit: 13.00.59 masih diterima, 13.01.00 sudah ditolak.
// Jumat, 4 Desember 2026, dipakai sebagai hari kerja contoh.
const wib = (clock, day = '2026-12-04') => new Date(`${day}T${clock}+07:00`);

const BOUNDARY_CASES = [
  ['07.59.59 WIB', '07:59:59', false],
  ['08.00.00 WIB', '08:00:00', true],
  ['12.59.59 WIB', '12:59:59', true],
  ['13.00.00 WIB', '13:00:00', true],
  ['13.00.59 WIB', '13:00:59', true],
  ['13.01.00 WIB', '13:01:00', false],
];

for (const [label, clock, expected] of BOUNDARY_CASES) {
  test(`same day pada ${label} ${expected ? 'diterima' : 'ditolak'}`, () => {
    assert.equal(isSameDayOpen(wib(clock)), expected);
  });
}

test('same day diterima Senin sampai Sabtu dan ditolak hari Minggu pada jam yang sama', () => {
  const days = [
    ['2026-11-30', 'Senin', true],
    ['2026-12-01', 'Selasa', true],
    ['2026-12-02', 'Rabu', true],
    ['2026-12-03', 'Kamis', true],
    ['2026-12-04', 'Jumat', true],
    ['2026-12-05', 'Sabtu', true],
    ['2026-12-06', 'Minggu', false],
  ];
  for (const [day, name, expected] of days) {
    assert.equal(isSameDayOpen(wib('10:00:00', day)), expected, name);
  }
});

test('batas jam dan hari memakai zona WIB, bukan UTC', () => {
  // 08.00 WIB = 01.00 UTC. Pada 01.00 UTC hari Jumat server UTC masih dini hari.
  assert.equal(isSameDayOpen(new Date('2026-12-04T01:00:00Z')), true);
  assert.equal(isSameDayOpen(new Date('2026-12-03T23:59:00Z')), false);
  // Sabtu 23.30 UTC = Minggu 06.30 WIB (tutup), walau di UTC masih Sabtu.
  assert.equal(isSameDayOpen(new Date('2026-12-05T23:30:00Z')), false);
  // Minggu 17.30 UTC = Senin 00.30 WIB: hari Senin, tetapi belum jam 08.00.
  assert.equal(isSameDayOpen(new Date('2026-12-06T17:30:00Z')), false);
});
