-- ============================================================
-- 001_initial_schema.sql
-- Kitap Dağıtım Operasyon Yönetim Sistemi - Ana Şema
-- ============================================================

-- ============================================================
-- ENUM TYPES
-- ============================================================

CREATE TYPE talep_durumu AS ENUM (
  'talep_alindi',
  'siparis_acildi',
  'urun_bekleniyor',
  'urun_geldi',
  'okul_icin_ayrildi',
  'kargoya_verildi',
  'teslim_edildi',
  'faturalanmadi',
  'fatura_kesildi',
  'tahsilat_bekleniyor',
  'tahsil_edildi',
  'kapandi'
);

CREATE TYPE stok_hareket_tipi AS ENUM (
  'giris',
  'okul_ayirma',
  'kargo_cikis',
  'iade_giris',
  'duzeltme'
);

CREATE TYPE iskonto_tipi AS ENUM (
  'yuzde_sabit',
  'urun_ozel',
  'set_kumulatif'
);

CREATE TYPE fatura_durumu AS ENUM (
  'bekliyor',
  'kesildi',
  'iptal'
);

CREATE TYPE tahsilat_durumu AS ENUM (
  'bekliyor',
  'kismi',
  'tamamlandi'
);

CREATE TYPE kargo_firmasi AS ENUM (
  'yurtici',
  'aras',
  'mng',
  'ptt',
  'surat',
  'diger'
);

CREATE TYPE sevkiyat_durumu AS ENUM (
  'hazirlaniyor',
  'kargoya_verildi',
  'teslim_edildi',
  'iade'
);

CREATE TYPE yayinevi_siparis_durumu AS ENUM (
  'acik',
  'kismi_geldi',
  'tamamlandi',
  'iptal'
);

-- ============================================================
-- YAYINEVLERI
-- ============================================================

CREATE TABLE yayinevleri (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kod           TEXT UNIQUE NOT NULL,
  ad            TEXT NOT NULL,
  yetkili_ad    TEXT,
  yetkili_tel   TEXT,
  yetkili_email TEXT,
  adres         TEXT,
  aktif         BOOLEAN DEFAULT true,
  notlar        TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- URUNLER
-- ============================================================

CREATE TABLE urunler (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barkod          TEXT UNIQUE,
  isbn            TEXT,
  urun_kodu       TEXT UNIQUE NOT NULL,
  ad              TEXT NOT NULL,
  yayinevi_id     UUID NOT NULL REFERENCES yayinevleri(id),
  seviye          TEXT,
  ders            TEXT,
  liste_fiyati    NUMERIC(10,2) NOT NULL DEFAULT 0,
  para_birimi     TEXT DEFAULT 'TRY',
  kritik_stok     INTEGER DEFAULT 3,
  aktif           BOOLEAN DEFAULT true,
  aciklama        TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_urunler_barkod ON urunler(barkod);
CREATE INDEX idx_urunler_yayinevi ON urunler(yayinevi_id);
CREATE INDEX idx_urunler_seviye_ders ON urunler(seviye, ders);
CREATE INDEX idx_urunler_ad ON urunler USING gin(to_tsvector('turkish', ad));

-- ============================================================
-- SETLER
-- ============================================================

CREATE TABLE setler (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  set_kodu    TEXT UNIQUE NOT NULL,
  ad          TEXT NOT NULL,
  seviye      TEXT,
  ders        TEXT,
  yayinevi_id UUID REFERENCES yayinevleri(id),
  aktif       BOOLEAN DEFAULT true,
  notlar      TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE set_icerikleri (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  set_id      UUID NOT NULL REFERENCES setler(id) ON DELETE CASCADE,
  urun_id     UUID NOT NULL REFERENCES urunler(id),
  adet        INTEGER NOT NULL DEFAULT 1,
  zorunlu     BOOLEAN DEFAULT true,
  sira        INTEGER DEFAULT 0,
  UNIQUE(set_id, urun_id)
);

-- ============================================================
-- OKULLAR
-- ============================================================

CREATE TABLE okullar (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  okul_kodu         TEXT UNIQUE NOT NULL,
  ad                TEXT NOT NULL,
  sehir             TEXT,
  ilce              TEXT,
  adres             TEXT,
  yetkili_ad        TEXT,
  yetkili_tel       TEXT,
  yetkili_email     TEXT,
  whatsapp_tel      TEXT,
  vergi_no          TEXT,
  vergi_dairesi     TEXT,
  fatura_tipi       TEXT DEFAULT 'e-fatura',
  odeme_vadesi_gun  INTEGER DEFAULT 30,
  aktif             BOOLEAN DEFAULT true,
  notlar            TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ISKONTO KURALLARI
-- ============================================================

CREATE TABLE iskonto_kurallari (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  okul_id         UUID NOT NULL REFERENCES okullar(id) ON DELETE CASCADE,
  yayinevi_id     UUID REFERENCES yayinevleri(id),
  urun_id         UUID REFERENCES urunler(id),
  set_id          UUID REFERENCES setler(id),
  iskonto_tipi    iskonto_tipi NOT NULL DEFAULT 'yuzde_sabit',
  iskonto_oran    NUMERIC(5,2),
  sabit_fiyat     NUMERIC(10,2),
  gecerlilik_bas  DATE,
  gecerlilik_bit  DATE,
  aktif           BOOLEAN DEFAULT true,
  notlar          TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_iskonto_okul ON iskonto_kurallari(okul_id);
CREATE INDEX idx_iskonto_lookup ON iskonto_kurallari(okul_id, yayinevi_id, urun_id);

-- ============================================================
-- TALEPLER
-- ============================================================

CREATE TABLE talepler (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  talep_no        TEXT UNIQUE NOT NULL,
  okul_id         UUID NOT NULL REFERENCES okullar(id),
  durum           talep_durumu DEFAULT 'talep_alindi',
  talep_tarihi    DATE NOT NULL DEFAULT CURRENT_DATE,
  istenen_tarih   DATE,
  aciklama        TEXT,
  notlar          TEXT,
  olusturan_id    UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_talepler_okul ON talepler(okul_id);
CREATE INDEX idx_talepler_durum ON talepler(durum);
CREATE INDEX idx_talepler_tarih ON talepler(talep_tarihi DESC);

CREATE TABLE talep_kalemleri (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  talep_id        UUID NOT NULL REFERENCES talepler(id) ON DELETE CASCADE,
  urun_id         UUID REFERENCES urunler(id),
  set_id          UUID REFERENCES setler(id),
  istenen_adet    INTEGER NOT NULL,
  onaylanan_adet  INTEGER,
  birim_fiyat     NUMERIC(10,2),
  iskonto_oran    NUMERIC(5,2),
  toplam_tutar    NUMERIC(10,2),
  notlar          TEXT,
  CONSTRAINT chk_urun_veya_set CHECK (
    (urun_id IS NOT NULL AND set_id IS NULL) OR
    (set_id IS NOT NULL AND urun_id IS NULL)
  )
);

CREATE INDEX idx_talep_kalemleri_talep ON talep_kalemleri(talep_id);
CREATE INDEX idx_talep_kalemleri_urun ON talep_kalemleri(urun_id);

-- ============================================================
-- YAYINEVI SIPARISLERI
-- ============================================================

CREATE TABLE yayinevi_siparisleri (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siparis_no      TEXT UNIQUE NOT NULL,
  yayinevi_id     UUID NOT NULL REFERENCES yayinevleri(id),
  durum           yayinevi_siparis_durumu DEFAULT 'acik',
  siparis_tarihi  DATE NOT NULL DEFAULT CURRENT_DATE,
  tahmini_gelis   DATE,
  siparis_kanali  TEXT DEFAULT 'email',
  toplam_tutar    NUMERIC(10,2),
  notlar          TEXT,
  olusturan_id    UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ys_yayinevi ON yayinevi_siparisleri(yayinevi_id);
CREATE INDEX idx_ys_durum ON yayinevi_siparisleri(durum);

CREATE TABLE yayinevi_siparis_kalemleri (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siparis_id      UUID NOT NULL REFERENCES yayinevi_siparisleri(id) ON DELETE CASCADE,
  urun_id         UUID NOT NULL REFERENCES urunler(id),
  istenen_adet    INTEGER NOT NULL,
  gelen_adet      INTEGER DEFAULT 0,
  alis_fiyati     NUMERIC(10,2),
  notlar          TEXT
);

CREATE INDEX idx_ysk_siparis ON yayinevi_siparis_kalemleri(siparis_id);
CREATE INDEX idx_ysk_urun ON yayinevi_siparis_kalemleri(urun_id);

-- Talep kalemi → Yayınevi sipariş kalemi bağlantısı
CREATE TABLE talep_siparis_baglanti (
  talep_kalem_id   UUID NOT NULL REFERENCES talep_kalemleri(id) ON DELETE CASCADE,
  siparis_kalem_id UUID NOT NULL REFERENCES yayinevi_siparis_kalemleri(id) ON DELETE CASCADE,
  adet             INTEGER NOT NULL,
  PRIMARY KEY (talep_kalem_id, siparis_kalem_id)
);

-- ============================================================
-- STOK HAREKETLERI (Event Sourcing - Ana stok omurgası)
-- ============================================================

CREATE TABLE stok_hareketleri (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  urun_id               UUID NOT NULL REFERENCES urunler(id),
  hareket_tipi          stok_hareket_tipi NOT NULL,
  adet                  INTEGER NOT NULL,  -- Pozitif: giriş, Negatif: çıkış
  barkod_okuma          TEXT,              -- Ham barkod string
  yayinevi_siparis_id   UUID REFERENCES yayinevi_siparisleri(id),
  talep_id              UUID REFERENCES talepler(id),
  talep_kalem_id        UUID REFERENCES talep_kalemleri(id),
  notlar                TEXT,
  olusturan_id          UUID REFERENCES auth.users(id),
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_stok_urun ON stok_hareketleri(urun_id);
CREATE INDEX idx_stok_created ON stok_hareketleri(created_at DESC);
CREATE INDEX idx_stok_tip ON stok_hareketleri(hareket_tipi);

-- Anlık stok view
CREATE OR REPLACE VIEW v_stok_anlik AS
SELECT
  u.id AS urun_id,
  u.urun_kodu,
  u.ad,
  u.barkod,
  u.seviye,
  u.ders,
  u.kritik_stok,
  y.ad AS yayinevi,
  y.kod AS yayinevi_kod,
  COALESCE(SUM(sh.adet), 0) AS mevcut_stok,
  COALESCE(SUM(CASE WHEN sh.hareket_tipi = 'okul_ayirma' THEN ABS(sh.adet) ELSE 0 END), 0) AS ayrilmis_stok,
  COALESCE(SUM(sh.adet), 0) - COALESCE(SUM(CASE WHEN sh.hareket_tipi = 'okul_ayirma' THEN ABS(sh.adet) ELSE 0 END), 0) AS serbest_stok
FROM urunler u
LEFT JOIN yayinevleri y ON y.id = u.yayinevi_id
LEFT JOIN stok_hareketleri sh ON sh.urun_id = u.id
WHERE u.aktif = true
GROUP BY u.id, u.urun_kodu, u.ad, u.barkod, u.seviye, u.ders, u.kritik_stok, y.ad, y.kod;

-- ============================================================
-- ESLESME KAYITLARI
-- ============================================================

CREATE TABLE eslesme_kayitlari (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stok_hareket_id   UUID NOT NULL REFERENCES stok_hareketleri(id),
  talep_kalem_id    UUID NOT NULL REFERENCES talep_kalemleri(id),
  eslesen_adet      INTEGER NOT NULL,
  ai_oneri          BOOLEAN DEFAULT false,
  ai_guven_skoru    NUMERIC(3,2),
  onaylayan_id      UUID REFERENCES auth.users(id),
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_eslesme_stok ON eslesme_kayitlari(stok_hareket_id);
CREATE INDEX idx_eslesme_talep ON eslesme_kayitlari(talep_kalem_id);

-- ============================================================
-- SEVKIYAT
-- ============================================================

CREATE TABLE sevkiyatlar (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sevkiyat_no     TEXT UNIQUE NOT NULL,
  okul_id         UUID NOT NULL REFERENCES okullar(id),
  kargo_firmasi   kargo_firmasi,
  takip_kodu      TEXT,
  kargo_ucreti    NUMERIC(10,2),
  sevk_tarihi     DATE NOT NULL DEFAULT CURRENT_DATE,
  teslim_tarihi   DATE,
  durum           sevkiyat_durumu DEFAULT 'hazirlaniyor',
  notlar          TEXT,
  olusturan_id    UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sevkiyat_okul ON sevkiyatlar(okul_id);
CREATE INDEX idx_sevkiyat_durum ON sevkiyatlar(durum);

CREATE TABLE sevkiyat_kalemleri (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sevkiyat_id     UUID NOT NULL REFERENCES sevkiyatlar(id) ON DELETE CASCADE,
  talep_kalem_id  UUID NOT NULL REFERENCES talep_kalemleri(id),
  sevk_adet       INTEGER NOT NULL,
  notlar          TEXT
);

-- Stok hareketlerine sevkiyat FK ekle
ALTER TABLE stok_hareketleri
  ADD COLUMN sevkiyat_id UUID REFERENCES sevkiyatlar(id);

-- ============================================================
-- FATURA
-- ============================================================

CREATE TABLE faturalar (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fatura_no       TEXT UNIQUE NOT NULL,
  okul_id         UUID NOT NULL REFERENCES okullar(id),
  sevkiyat_id     UUID REFERENCES sevkiyatlar(id),
  talep_id        UUID REFERENCES talepler(id),
  fatura_tarihi   DATE NOT NULL DEFAULT CURRENT_DATE,
  vade_tarihi     DATE,
  toplam_tutar    NUMERIC(10,2) NOT NULL DEFAULT 0,
  kdv_orani       NUMERIC(4,2) DEFAULT 0,
  kdv_tutari      NUMERIC(10,2) DEFAULT 0,
  genel_toplam    NUMERIC(10,2) NOT NULL DEFAULT 0,
  durum           fatura_durumu DEFAULT 'bekliyor',
  muhasebe_ref    TEXT,
  notlar          TEXT,
  olusturan_id    UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fatura_okul ON faturalar(okul_id);
CREATE INDEX idx_fatura_durum ON faturalar(durum);
CREATE INDEX idx_fatura_tarih ON faturalar(fatura_tarihi DESC);

-- ============================================================
-- TAHSILAT
-- ============================================================

CREATE TABLE tahsilatlar (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fatura_id         UUID NOT NULL REFERENCES faturalar(id),
  okul_id           UUID NOT NULL REFERENCES okullar(id),
  tahsilat_tarihi   DATE NOT NULL DEFAULT CURRENT_DATE,
  tutar             NUMERIC(10,2) NOT NULL,
  odeme_yontemi     TEXT DEFAULT 'havale',
  banka             TEXT,
  aciklama          TEXT,
  muhasebe_ref      TEXT,
  durum             tahsilat_durumu DEFAULT 'tamamlandi',
  olusturan_id      UUID REFERENCES auth.users(id),
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tahsilat_fatura ON tahsilatlar(fatura_id);
CREATE INDEX idx_tahsilat_okul ON tahsilatlar(okul_id);

-- ============================================================
-- AI AGENT LOG
-- ============================================================

CREATE TABLE agent_sohbetleri (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kullanici_id UUID REFERENCES auth.users(id),
  baslik      TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE agent_mesajlari (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sohbet_id   UUID NOT NULL REFERENCES agent_sohbetleri(id) ON DELETE CASCADE,
  rol         TEXT NOT NULL CHECK (rol IN ('user', 'assistant', 'tool')),
  icerik      TEXT,
  tool_name   TEXT,
  tool_input  JSONB,
  tool_output JSONB,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_agent_mesaj_sohbet ON agent_mesajlari(sohbet_id, created_at ASC);

-- ============================================================
-- SAYAC (Otomatik numara üretimi)
-- ============================================================

CREATE TABLE sayac (
  prefix    TEXT PRIMARY KEY,
  son_sayi  INTEGER DEFAULT 0,
  yil       INTEGER DEFAULT EXTRACT(YEAR FROM NOW())::INTEGER
);

INSERT INTO sayac(prefix) VALUES ('T'), ('YS'), ('SEV'), ('F');

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER yayinevleri_updated_at BEFORE UPDATE ON yayinevleri FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER urunler_updated_at BEFORE UPDATE ON urunler FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER setler_updated_at BEFORE UPDATE ON setler FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER okullar_updated_at BEFORE UPDATE ON okullar FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER talepler_updated_at BEFORE UPDATE ON talepler FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER yayinevi_siparisleri_updated_at BEFORE UPDATE ON yayinevi_siparisleri FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER sevkiyatlar_updated_at BEFORE UPDATE ON sevkiyatlar FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER faturalar_updated_at BEFORE UPDATE ON faturalar FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER agent_sohbetleri_updated_at BEFORE UPDATE ON agent_sohbetleri FOR EACH ROW EXECUTE FUNCTION update_updated_at();
