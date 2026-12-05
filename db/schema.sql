-- Aman dijalankan berulang kali.
CREATE TABLE IF NOT EXISTS orders (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text        NOT NULL,
  phone         text        NOT NULL,
  address       text        NOT NULL,
  service       text        NOT NULL,
  same_day      boolean     NOT NULL DEFAULT false,
  notes         text        NOT NULL DEFAULT '',
  status        text        NOT NULL DEFAULT 'dijemput'
                CHECK (status IN ('dijemput', 'diproses', 'selesai')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Untuk database yang tabel orders-nya dibuat sebelum ada kolom catatan.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC);

CREATE TABLE IF NOT EXISTS admins (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text        UNIQUE NOT NULL,
  password_hash text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
