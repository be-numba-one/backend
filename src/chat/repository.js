// Riwayat hasil layanan chat/AI (syarat "riwayat hasil Gen AI tersimpan di database").
// message boleh null: lihat CHAT_LOG_MESSAGES di docs/deploy.md.
export function createChatLogsRepository(pool) {
  return {
    async record({ message, intent, confidence, action, answer, source }) {
      await pool.query(
        `INSERT INTO chat_logs (message, intent, confidence, action, answer, source)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [message, intent, confidence, action, answer, source],
      );
    },
  };
}
