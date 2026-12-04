export default defineNitroPlugin(async () => {
  const database = useDatabase()

  
  await database.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      terms_accepted_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await database.query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await database.query(`
    CREATE INDEX IF NOT EXISTS sessions_user_id_idx
    ON sessions(user_id)
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
      description TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'media'
        CHECK (priority IN ('baja', 'media', 'alta')),
      due_date DATE,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'done')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await database.query(`
    CREATE INDEX IF NOT EXISTS tasks_user_status_due_date_idx
    ON tasks(user_id, status, due_date)
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS operations_orders (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL CHECK (char_length(btrim(customer_name)) BETWEEN 1 AND 120),
      product_name TEXT NOT NULL CHECK (char_length(btrim(product_name)) BETWEEN 1 AND 160),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      net_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (net_amount >= 0),
      vat_rate NUMERIC(5, 2) NOT NULL DEFAULT 19 CHECK (vat_rate = 19),
      vat_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (vat_amount >= 0),
      total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
      due_date DATE,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'preparing', 'shipped', 'delivered', 'cancelled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await database.query(`
    ALTER TABLE operations_orders
    ADD COLUMN IF NOT EXISTS net_amount NUMERIC(12, 2)
  `)

  await database.query(`
    ALTER TABLE operations_orders
    ADD COLUMN IF NOT EXISTS vat_rate NUMERIC(5, 2)
  `)

  await database.query(`
    ALTER TABLE operations_orders
    ADD COLUMN IF NOT EXISTS vat_amount NUMERIC(12, 2)
  `)

  await database.query(`
    UPDATE operations_orders
    SET
      net_amount = COALESCE(net_amount, total_amount),
      vat_rate = COALESCE(vat_rate, 19),
      vat_amount = COALESCE(vat_amount, ROUND(COALESCE(net_amount, total_amount) * 0.19, 0)),
      total_amount = CASE
        WHEN vat_amount IS NULL
          THEN COALESCE(net_amount, total_amount) + ROUND(COALESCE(net_amount, total_amount) * 0.19, 0)
        ELSE total_amount
      END
    WHERE net_amount IS NULL OR vat_rate IS NULL OR vat_amount IS NULL
  `)

  await database.query(`
    ALTER TABLE operations_orders
    ALTER COLUMN net_amount SET NOT NULL,
    ALTER COLUMN vat_rate SET NOT NULL,
    ALTER COLUMN vat_amount SET NOT NULL
  `)

  await database.query(`
    CREATE INDEX IF NOT EXISTS operations_orders_user_status_date_idx
    ON operations_orders(user_id, status, due_date)
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS operations_deliveries (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_id UUID REFERENCES operations_orders(id) ON DELETE SET NULL,
      recipient TEXT NOT NULL CHECK (char_length(btrim(recipient)) BETWEEN 1 AND 120),
      address TEXT NOT NULL CHECK (char_length(btrim(address)) BETWEEN 1 AND 300),
      scheduled_date DATE,
      status TEXT NOT NULL DEFAULT 'scheduled'
        CHECK (status IN ('scheduled', 'in_transit', 'delivered', 'delayed', 'cancelled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await database.query(`
    CREATE INDEX IF NOT EXISTS operations_deliveries_user_status_date_idx
    ON operations_deliveries(user_id, status, scheduled_date)
  `)

  await database.query(`
    CREATE TABLE IF NOT EXISTS operations_inventory (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sku TEXT NOT NULL DEFAULT '',
      product_name TEXT NOT NULL CHECK (char_length(btrim(product_name)) BETWEEN 1 AND 160),
      quantity NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
      minimum_quantity NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (minimum_quantity >= 0),
      unit TEXT NOT NULL DEFAULT 'unidades'
        CHECK (char_length(btrim(unit)) BETWEEN 1 AND 24),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await database.query(`
    CREATE INDEX IF NOT EXISTS operations_inventory_user_name_idx
    ON operations_inventory(user_id, product_name)
  `)
})
