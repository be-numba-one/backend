// Semua SQL ada di sini. Nilai dari pengguna selalu lewat parameter ($1, $2),
// tidak pernah disambung ke teks query, supaya aman dari SQL injection.
const COLUMNS = `
  id,
  customer_name AS "customerName",
  phone,
  address,
  service,
  same_day AS "sameDay",
  notes,
  status,
  created_at AS "createdAt"`;

export function createOrdersRepository(db) {
  return {
    async create({ customerName, phone, address, service, sameDay, notes }) {
      const { rows } = await db.query(
        `INSERT INTO orders (customer_name, phone, address, service, same_day, notes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLUMNS}`,
        [customerName, phone, address, service, sameDay, notes],
      );
      return rows[0];
    },

    async list() {
      const { rows } = await db.query(
        `SELECT ${COLUMNS} FROM orders ORDER BY created_at DESC LIMIT 100`,
      );
      return rows;
    },

    async updateStatus(id, status) {
      const { rows } = await db.query(
        `UPDATE orders SET status = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
        [id, status],
      );
      return rows[0] ?? null;
    },
  };
}
