// TIRUAN: pencocokan kata kunci, BUKAN model AI. Dipakai saat pengembangan lokal dan sebagai
// cadangan produksi ketika layanan AI gagal, jadi teksnya harus pantas dibaca pelanggan.
// Tiruan tidak tahu harga, jam buka, atau lokasi; pertanyaan itu diarahkan ke admin, bukan dikarang.
const RULES = [
  [/komplain|rusak|hilang|luntur|kecewa/i, 'komplain'],
  [/status|nota|sudah selesai|udah selesai/i, 'status_pesanan'],
  [/harga|berapa|biaya|tarif/i, 'harga'],
  [/pesan|jemput|order/i, 'pemesanan'],
  [/\bjam\b|\bbuka\b|\btutup\b/i, 'jam_operasional'],
  [/lokasi|alamat|di ?mana/i, 'lokasi'],
  [/\b(halo|hai|pagi|siang|sore|malam)\b/i, 'sapaan_umum'],
];

// Hanya sapaan dan pemesanan yang bisa ditangani tiruan; sisanya diarahkan ke admin.
const ACTIONS = {
  sapaan_umum: 'answer',
  pemesanan: 'open_order_form',
};

const ANSWERS = {
  answer: 'Halo! Ada yang bisa kami bantu soal laundry Anda?',
  open_order_form: 'Silakan isi form pesanan di atas.',
  escalate_admin: 'Maaf, asisten otomatis kami sedang tidak bisa menjawab ini. Silakan hubungi admin Cinta Laundry.',
};

export async function mockChat(message) {
  const intent = RULES.find(([pattern]) => pattern.test(message))?.[1] ?? 'layanan';
  const action = ACTIONS[intent] ?? 'escalate_admin';

  return { intent, confidence: 0.5, action, answer: ANSWERS[action] };
}
