-- Masukan pelanggan dari halaman Bantuan. Dibaca pemilik lewat POS dan dihapus setelah 90 hari.
CREATE TABLE feedback (
	id         TEXT PRIMARY KEY,
	outlet_id  TEXT NOT NULL,
	category   TEXT NOT NULL,
	note       TEXT NOT NULL,
	order_id   TEXT,
	whatsapp   TEXT,
	created_at INTEGER NOT NULL,
	done_at    INTEGER
);
CREATE INDEX idx_feedback_outlet ON feedback (outlet_id, created_at);
