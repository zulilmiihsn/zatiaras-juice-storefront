-- Only a verified gateway transaction can release a pending payment to the POS.
ALTER TABLE orders ADD COLUMN gateway_transaction_id TEXT;
ALTER TABLE orders ADD COLUMN gateway_qr_url TEXT;
CREATE UNIQUE INDEX uq_orders_gateway_transaction ON orders (gateway_transaction_id);
CREATE INDEX idx_orders_outlet_progress ON orders (outlet_id, state, created_at, id);
