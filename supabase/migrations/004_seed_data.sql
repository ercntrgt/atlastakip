-- ============================================================
-- 004_seed_data.sql
-- Yayınevleri ve temel veriler
-- ============================================================

-- Yayınevleri (Excel'den gelen 9 yayınevi)
INSERT INTO yayinevleri (kod, ad, aktif) VALUES
  ('AYRAC',        'Ayraç Yayınları',           true),
  ('UC_YILDIZ',    '3 Yıldız Yayınları',        true),
  ('BORA',         'Bora Dağıtım',              true),
  ('KEY',          'Key Yayınları',             true),
  ('TIMAS',        'Timaş Çocuk Yayınları',     true),
  ('EGITIM_PARKI', 'Eğitim Parkı',              true),
  ('EDUCAT',       'Educat',                    true),
  ('PEARSON',      'Pearson',                   true),
  ('DIGER',        'Diğer',                     true)
ON CONFLICT (kod) DO NOTHING;

-- Seviye sabitleri (referans için yorum)
-- '3 Yaş', '4 Yaş', '5 Yaş', '6 Yaş'
-- '1.Sınıf', '2.Sınıf', ..., '12.Sınıf'
-- 'Okul Öncesi', 'İlkokul', 'Ortaokul', 'Lise'

-- Ders sabitleri (referans)
-- 'Türkçe', 'İngilizce', 'Matematik', 'Fen Bilimleri'
-- 'Sosyal Bilgiler', 'Almanca', 'Dijital Platform', 'STEM', 'Genel'
