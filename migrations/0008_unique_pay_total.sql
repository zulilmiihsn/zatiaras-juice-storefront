-- Pembayaran QRIS statis: keunikan berlaku per nominal bayar (total + kode unik) per outlet,
-- bukan kode unik saja. Contoh: Rp12.050 dan Rp13.050 boleh aktif bersamaan.
DROP INDEX IF EXISTS uq_orders_open_code;
CREATE UNIQUE INDEX uq_orders_open_code
	ON orders (outlet_id, (total + unique_code))
	WHERE state = 'AWAITING_CASHIER' AND unique_code > 0;
