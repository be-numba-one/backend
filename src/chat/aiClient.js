// Klien layanan AI (FastAPI, tim Gen AI). Bentuk hasilnya sama dengan mockChat:
// { intent, confidence, action, answer }. Frontend tidak pernah memanggil layanan ini.
//
// Aturan penting:
// - Kunci API dikirim lewat header X-API-Key dan TIDAK PERNAH masuk ke pesan galat atau log.
// - Isi pesan pelanggan tidak ikut ke pesan galat.
// - Galat apa pun dilempar sebagai Error biasa; router mengubahnya menjadi 503 AI_UNAVAILABLE.

export const DEFAULT_AI_TIMEOUT_MS = 25_000;

const ACTIONS = new Set(['answer', 'open_order_form', 'escalate_admin']);
const KNOWN_INTENTS = new Set([
  'pemesanan',
  'status_pesanan',
  'harga',
  'layanan',
  'jam_operasional',
  'lokasi',
  'komplain',
  'sapaan_umum',
]);
const MAX_ANSWER_LENGTH = 2000;

export function normalizeAiResult(body) {
  if (!body || typeof body !== 'object') throw new Error('Balasan layanan AI tidak berbentuk objek.');

  const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
  if (!answer) throw new Error('Balasan layanan AI tidak berisi jawaban.');

  const intent = typeof body.intent === 'string' ? body.intent.trim() : '';
  if (!intent) throw new Error('Balasan layanan AI tidak berisi intent.');
  // Label di luar daftar tidak menggagalkan jawaban, tetapi dicatat agar tim AI tahu.
  if (!KNOWN_INTENTS.has(intent)) console.warn(`Intent dari layanan AI di luar kontrak: ${intent.slice(0, 40)}`);

  if (typeof body.confidence !== 'number' || !Number.isFinite(body.confidence)) {
    throw new Error('Balasan layanan AI tidak berisi confidence berupa angka.');
  }

  let action = typeof body.action === 'string' ? body.action.trim() : '';
  if (!ACTIONS.has(action)) {
    console.warn(`Aksi dari layanan AI di luar kontrak: ${action.slice(0, 40)}`);
    action = 'escalate_admin'; // pilihan aman: pelanggan diarahkan ke admin
  }

  return {
    intent,
    confidence: Math.min(1, Math.max(0, body.confidence)),
    action,
    answer: answer.slice(0, MAX_ANSWER_LENGTH),
  };
}

export function createAiChat({ baseUrl, apiKey, timeoutMs = DEFAULT_AI_TIMEOUT_MS, fetchImpl = fetch }) {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat`;

  return async function aiChat(message) {
    let response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'X-API-Key': apiKey } : {}),
        },
        body: JSON.stringify({ message }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (error?.name === 'TimeoutError') {
        throw new Error(`Layanan AI tidak menjawab dalam ${timeoutMs} ms.`);
      }
      throw new Error(`Layanan AI tidak terjangkau (${error?.cause?.code ?? error?.name ?? 'galat jaringan'}).`);
    }

    if (!response.ok) throw new Error(`Layanan AI membalas status ${response.status}.`);

    let body;
    try {
      body = await response.json();
    } catch {
      throw new Error('Balasan layanan AI bukan JSON.');
    }
    return normalizeAiResult(body);
  };
}
