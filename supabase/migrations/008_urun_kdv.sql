-- Ürünlere varsayılan KDV oranı alanı
ALTER TABLE urunler ADD COLUMN IF NOT EXISTS kdv_orani numeric NOT NULL DEFAULT 0;
