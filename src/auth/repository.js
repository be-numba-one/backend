// Semua SQL akun admin ada di sini. Nilai dari pengguna selalu lewat parameter ($1, $2).
const COLUMNS = `
  id,
  username,
  password_hash AS "passwordHash",
  created_at AS "createdAt"`;

export function createAdminsRepository(db) {
  return {
    async findByUsername(username) {
      const { rows } = await db.query(
        `SELECT ${COLUMNS} FROM admins WHERE username = $1 LIMIT 1`,
        [username],
      );
      return rows[0] ?? null;
    },

    async upsert({ username, passwordHash }) {
      const { rows } = await db.query(
        `INSERT INTO admins (username, password_hash)
         VALUES ($1, $2)
         ON CONFLICT (username)
         DO UPDATE SET password_hash = EXCLUDED.password_hash
         RETURNING id, username, created_at AS "createdAt"`,
        [username, passwordHash],
      );
      return rows[0];
    },
  };
}
