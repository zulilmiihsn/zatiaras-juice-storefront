-- Jadwal ambil disimpan sebagai epoch milidetik. Pesanan biasa memakai created_at untuk batas bayar.
ALTER TABLE orders ADD COLUMN group_whatsapp TEXT;
ALTER TABLE orders ADD COLUMN pickup_at INTEGER;
ALTER TABLE orders ADD COLUMN payment_started_at INTEGER;
