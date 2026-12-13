-- Older orders do not have a client key. SQLite allows multiple NULL values in a unique index.
ALTER TABLE orders ADD COLUMN checkout_key TEXT;
ALTER TABLE orders ADD COLUMN checkout_fingerprint TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_checkout_key ON orders (checkout_key);
