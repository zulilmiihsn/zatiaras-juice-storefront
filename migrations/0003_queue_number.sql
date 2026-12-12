-- Nomor antrean harian dari ZatiarasPOS. Diisi saat kasir menerima pesanan, supaya pelanggan
-- melihat nomor yang sama dengan yang dipakai kasir di layar antrean dan struk.
ALTER TABLE orders ADD COLUMN queue_number INTEGER;
