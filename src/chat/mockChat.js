// TIRUAN untuk pengembangan: pencocokan kata kunci, BUKAN model AI.
// Nanti diganti pemanggil layanan AI dengan bentuk hasil yang sama.
const RULES = [
  [/komplain|rusak|hilang|luntur|kecewa/i, 'komplain'],
  [/status|nota|sudah selesai|udah selesai/i, 'status_pesanan'],
  [/harga|berapa|biaya|tarif/i, 'harga'],
  [/pesan|jemput|order/i, 'pemesanan'],
  [/\bjam\b|\bbuka\b|\btutup\b/i, 'jam_operasional'],
  [/lokasi|alamat|di ?mana/i, 'lokasi'],
  [/\b(halo|hai|pagi|siang|sore|malam)\b/i, 'sapaan_umum'],
];

const ACTIONS = {
  pemesanan: 'open_order_form',
  komplain: 'escalate_admin',
  status_pesanan: 'escalate_admin',
  layanan: 'escalate_admin',
};

const ANSWERS = {
  answer: '(jawaban dummy)',
  open_order_form: 'Silakan isi form pesanan di atas.',
  escalate_admin: 'Pertanyaan ini akan diteruskan ke admin. (dummy)',
};

export async function mockChat(message) {
  const intent = RULES.find(([pattern]) => pattern.test(message))?.[1] ?? 'layanan';
  const action = ACTIONS[intent] ?? 'answer';

  return { intent, confidence: 0.5, action, answer: ANSWERS[action] };
}
