-- ============================================================
-- 002_functions.sql
-- İş mantığı fonksiyonları
-- ============================================================

-- ============================================================
-- OTOMATIK NUMARA ÜRETİMİ
-- ============================================================

CREATE OR REPLACE FUNCTION sonraki_numara(p_prefix TEXT)
RETURNS TEXT AS $$
DECLARE
  v_yil    INTEGER := EXTRACT(YEAR FROM NOW())::INTEGER;
  v_sayi   INTEGER;
BEGIN
  UPDATE sayac
  SET son_sayi = CASE WHEN yil = v_yil THEN son_sayi + 1 ELSE 1 END,
      yil = v_yil
  WHERE prefix = p_prefix
  RETURNING son_sayi INTO v_sayi;

  RETURN p_prefix || '-' || v_yil || '-' || LPAD(v_sayi::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FİYAT HESAPLAMA
-- Öncelik: ürün bazlı özel > yayınevi bazlı > genel okul iskontosu
-- ============================================================

CREATE OR REPLACE FUNCTION hesapla_net_fiyat(
  p_okul_id      UUID,
  p_urun_id      UUID,
  p_liste_fiyati NUMERIC
)
RETURNS NUMERIC AS $$
DECLARE
  v_iskonto   iskonto_kurallari%ROWTYPE;
  v_yayinevi  UUID;
BEGIN
  SELECT yayinevi_id INTO v_yayinevi FROM urunler WHERE id = p_urun_id;

  -- 1. Ürün bazlı özel kural
  SELECT * INTO v_iskonto
  FROM iskonto_kurallari
  WHERE okul_id = p_okul_id
    AND urun_id = p_urun_id
    AND aktif = true
    AND (gecerlilik_bas IS NULL OR gecerlilik_bas <= CURRENT_DATE)
    AND (gecerlilik_bit IS NULL OR gecerlilik_bit >= CURRENT_DATE)
  ORDER BY created_at DESC LIMIT 1;

  IF FOUND THEN
    IF v_iskonto.sabit_fiyat IS NOT NULL THEN
      RETURN v_iskonto.sabit_fiyat;
    END IF;
    IF v_iskonto.iskonto_oran IS NOT NULL THEN
      RETURN ROUND(p_liste_fiyati * (1 - v_iskonto.iskonto_oran / 100), 2);
    END IF;
  END IF;

  -- 2. Yayınevi bazlı kural
  SELECT * INTO v_iskonto
  FROM iskonto_kurallari
  WHERE okul_id = p_okul_id
    AND yayinevi_id = v_yayinevi
    AND urun_id IS NULL
    AND set_id IS NULL
    AND aktif = true
    AND (gecerlilik_bas IS NULL OR gecerlilik_bas <= CURRENT_DATE)
    AND (gecerlilik_bit IS NULL OR gecerlilik_bit >= CURRENT_DATE)
  ORDER BY created_at DESC LIMIT 1;

  IF FOUND AND v_iskonto.iskonto_oran IS NOT NULL THEN
    RETURN ROUND(p_liste_fiyati * (1 - v_iskonto.iskonto_oran / 100), 2);
  END IF;

  -- 3. Genel okul iskontosu
  SELECT * INTO v_iskonto
  FROM iskonto_kurallari
  WHERE okul_id = p_okul_id
    AND yayinevi_id IS NULL
    AND urun_id IS NULL
    AND set_id IS NULL
    AND aktif = true
    AND (gecerlilik_bas IS NULL OR gecerlilik_bas <= CURRENT_DATE)
    AND (gecerlilik_bit IS NULL OR gecerlilik_bit >= CURRENT_DATE)
  ORDER BY created_at DESC LIMIT 1;

  IF FOUND AND v_iskonto.iskonto_oran IS NOT NULL THEN
    RETURN ROUND(p_liste_fiyati * (1 - v_iskonto.iskonto_oran / 100), 2);
  END IF;

  -- 4. İskonto yok, liste fiyatı
  RETURN p_liste_fiyati;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- DURUM MAKİNESİ - Geçerli geçişleri kontrol et
-- ============================================================

CREATE OR REPLACE FUNCTION talep_durum_gecis_kontrol(
  p_mevcut talep_durumu,
  p_yeni   talep_durumu
)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN CASE p_mevcut
    WHEN 'talep_alindi'        THEN p_yeni IN ('siparis_acildi', 'okul_icin_ayrildi')
    WHEN 'siparis_acildi'      THEN p_yeni IN ('urun_bekleniyor', 'urun_geldi')
    WHEN 'urun_bekleniyor'     THEN p_yeni IN ('urun_geldi')
    WHEN 'urun_geldi'          THEN p_yeni IN ('okul_icin_ayrildi')
    WHEN 'okul_icin_ayrildi'   THEN p_yeni IN ('kargoya_verildi')
    WHEN 'kargoya_verildi'     THEN p_yeni IN ('teslim_edildi')
    WHEN 'teslim_edildi'       THEN p_yeni IN ('faturalanmadi')
    WHEN 'faturalanmadi'       THEN p_yeni IN ('fatura_kesildi')
    WHEN 'fatura_kesildi'      THEN p_yeni IN ('tahsilat_bekleniyor')
    WHEN 'tahsilat_bekleniyor' THEN p_yeni IN ('tahsil_edildi')
    WHEN 'tahsil_edildi'       THEN p_yeni IN ('kapandi')
    ELSE false
  END;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- STOK SORGULAMA YARDIMCI FONKSİYONLARI
-- ============================================================

-- Belirli bir ürün için stok özeti
CREATE OR REPLACE FUNCTION get_urun_stok(p_urun_id UUID)
RETURNS TABLE(
  mevcut_stok  BIGINT,
  ayrilmis_stok BIGINT,
  serbest_stok BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(SUM(adet), 0)::BIGINT AS mevcut_stok,
    COALESCE(SUM(CASE WHEN hareket_tipi = 'okul_ayirma' THEN ABS(adet) ELSE 0 END), 0)::BIGINT AS ayrilmis_stok,
    (COALESCE(SUM(adet), 0) - COALESCE(SUM(CASE WHEN hareket_tipi = 'okul_ayirma' THEN ABS(adet) ELSE 0 END), 0))::BIGINT AS serbest_stok
  FROM stok_hareketleri
  WHERE urun_id = p_urun_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- ÖZET SORGULAR (Dashboard için)
-- ============================================================

-- Bekleyen işler sayısı
CREATE OR REPLACE FUNCTION get_bekleyen_isler()
RETURNS TABLE(
  kategori TEXT,
  adet     BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 'Yayınevine geçilmemiş talepler'::TEXT,
    COUNT(*)::BIGINT
  FROM talepler WHERE durum = 'talep_alindi'
  UNION ALL
  SELECT 'Eşleştirilmemiş giriş'::TEXT,
    COUNT(DISTINCT sh.id)::BIGINT
  FROM stok_hareketleri sh
  WHERE sh.hareket_tipi = 'giris'
    AND sh.id NOT IN (SELECT stok_hareket_id FROM eslesme_kayitlari)
  UNION ALL
  SELECT 'Kargoya verilmemiş hazır'::TEXT,
    COUNT(*)::BIGINT
  FROM talepler WHERE durum = 'okul_icin_ayrildi'
  UNION ALL
  SELECT 'Faturalanmamış sevkler'::TEXT,
    COUNT(*)::BIGINT
  FROM talepler WHERE durum = 'faturalanmadi'
  UNION ALL
  SELECT 'Tahsilat bekleyen'::TEXT,
    COUNT(*)::BIGINT
  FROM faturalar WHERE durum = 'kesildi'
    AND id NOT IN (
      SELECT fatura_id FROM tahsilatlar WHERE durum = 'tamamlandi'
    );
END;
$$ LANGUAGE plpgsql;

-- Kritik stok uyarısı
CREATE OR REPLACE VIEW v_kritik_stok AS
SELECT
  v.*,
  (v.mevcut_stok - v.kritik_stok) AS stok_fark
FROM v_stok_anlik v
WHERE v.mevcut_stok <= v.kritik_stok
  AND v.kritik_stok > 0
ORDER BY v.mevcut_stok ASC;
