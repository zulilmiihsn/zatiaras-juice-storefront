-- Pengikat produk web (slug) ke ID produk POS per outlet, dipelajari otomatis dari kecocokan nama.
-- ID POS beda per cabang dan per lingkungan (staging/produksi), jadi tidak ditulis statis di kode.
-- Setelah terikat, ganti nama di POS tidak memutus kecocokan.
CREATE TABLE pos_product_binding (
  outlet_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  pos_product_id TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (outlet_id, slug),
  UNIQUE (outlet_id, pos_product_id)
);
