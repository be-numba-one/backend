// Pemanggil AI service: bentuk hasil disamakan dengan mockChat.
const ACTIONS = new Set(['answer', 'open_order_form', 'escalate_admin']);

export function createAiChat({ baseUrl, apiKey, fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  return async (message) => {
    if (!baseUrl || !String(baseUrl).trim() || !apiKey || !String(apiKey).trim()) {
      throw new Error('Konfigurasi AI service belum lengkap (AI_SERVICE_URL/AI_SERVICE_API_KEY).');
    }

    const url = `${String(baseUrl).replace(/\/+$/, '')}/chat`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify({ message }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    // Body respons dan kunci tidak ikut dimasukkan ke pesan error.
    if (!res.ok) {
      throw new Error(`AI service membalas ${res.status}`);
    }

    const data = (await res.json()) ?? {};
    if (typeof data.answer !== 'string' || !data.answer.trim()) {
      throw new Error('AI service membalas tanpa jawaban yang valid.');
    }

    return {
      intent: typeof data.intent === 'string' && data.intent.trim() ? data.intent : 'layanan',
      confidence:
        typeof data.confidence === 'number' && Number.isFinite(data.confidence) ? Math.min(1, Math.max(0, data.confidence)) : 0.5,
      // Aksi di luar kontrak diserahkan ke admin, bukan dianggap jawaban biasa.
      action: ACTIONS.has(data.action) ? data.action : 'escalate_admin',
      answer: data.answer,
    };
  };
}

// Bila AI service gagal, pakai fallback (mockChat) dan laporkan lewat onError.
export function withFallback(primary, fallback, onError = () => {}) {
  return async (message) => {
    try {
      return await primary(message);
    } catch (error) {
      onError(error);
      return fallback(message);
    }
  };
}
