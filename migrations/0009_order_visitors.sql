-- Pembatas pesanan palsu per pengunjung. visitor = HMAC alamat internet, bukan alamat aslinya.
-- Baris yang lewat 30 menit dihapus saat pesanan berikutnya masuk.
CREATE TABLE order_visitors (
	visitor TEXT NOT NULL,
	at      INTEGER NOT NULL
);
CREATE INDEX idx_order_visitors ON order_visitors (visitor, at);
