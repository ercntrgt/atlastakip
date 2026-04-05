-- ============================================================
-- 007_fatura_kalemleri.sql
-- Fatura kalemleri (ürün bazlı fatura satırları + iskonto)
-- ============================================================

CREATE TABLE IF NOT EXISTS fatura_kalemleri (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fatura_id       uuid NOT NULL REFERENCES faturalar(id) ON DELETE CASCADE,
  urun_id         uuid REFERENCES urunler(id) ON DELETE SET NULL,
  aciklama        text,           -- serbest metin satırı (ürün yoksa)
  adet            numeric NOT NULL DEFAULT 1,
  birim_fiyat     numeric NOT NULL DEFAULT 0,
  iskonto_oran    numeric,        -- % iskonto (0-100)
  iskonto_tutar   numeric,        -- sabit TL iskonto (birim başına)
  kdv_oran        numeric NOT NULL DEFAULT 0,
  satir_toplam    numeric NOT NULL DEFAULT 0,  -- hesaplanan net tutar
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE fatura_kalemleri ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fatura_kalemleri_all" ON fatura_kalemleri FOR ALL USING (true) WITH CHECK (true);
