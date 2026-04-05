-- ============================================================
-- 006_new_features.sql
-- Tedarikçi tablosu (005'ten güvenli tekrar), nullable fatura_id,
-- okul kitap şablonları
-- ============================================================

-- Tedarikçiler (005 uygulanmadıysa burada oluştur)
CREATE TABLE IF NOT EXISTS tedarikciler (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad            text NOT NULL,
  kod           text NOT NULL UNIQUE,
  yetkili_ad    text,
  yetkili_tel   text,
  yetkili_email text,
  adres         text,
  aktif         boolean NOT NULL DEFAULT true,
  notlar        text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tedarikciler ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tedarikciler_all" ON tedarikciler;
CREATE POLICY "tedarikciler_all" ON tedarikciler FOR ALL USING (true) WITH CHECK (true);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_tedarikciler_updated_at'
  ) THEN
    CREATE TRIGGER set_tedarikciler_updated_at
      BEFORE UPDATE ON tedarikciler
      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  END IF;
END $$;

-- Yayınevlerine tedarikçi bağlantısı
ALTER TABLE yayinevleri
  ADD COLUMN IF NOT EXISTS tedarikci_id uuid REFERENCES tedarikciler(id) ON DELETE SET NULL;

-- Ürünlere tedarikçi alanı
ALTER TABLE urunler
  ADD COLUMN IF NOT EXISTS tedarikci_id uuid REFERENCES tedarikciler(id) ON DELETE SET NULL;

-- İskonto kurallarına tedarikçi kapsamı
ALTER TABLE iskonto_kurallari
  ADD COLUMN IF NOT EXISTS tedarikci_id uuid REFERENCES tedarikciler(id) ON DELETE CASCADE;

-- Kullanıcı profilleri (log için)
CREATE TABLE IF NOT EXISTS kullanici_profilleri (
  id         uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  ad_soyad   text,
  email      text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE kullanici_profilleri ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiller_all" ON kullanici_profilleri;
CREATE POLICY "profiller_all" ON kullanici_profilleri FOR ALL USING (true) WITH CHECK (true);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'set_kullanici_profilleri_updated_at'
  ) THEN
    CREATE TRIGGER set_kullanici_profilleri_updated_at
      BEFORE UPDATE ON kullanici_profilleri
      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  END IF;
END $$;

-- Yeni kullanıcı kaydında otomatik profil
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.kullanici_profilleri (id, email, ad_soyad)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Mevcut kullanıcılar için profil
INSERT INTO public.kullanici_profilleri (id, email, ad_soyad)
SELECT id, email, COALESCE(raw_user_meta_data->>'full_name', email)
FROM auth.users
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  ad_soyad = COALESCE(EXCLUDED.ad_soyad, kullanici_profilleri.ad_soyad);

-- Tahsilatlar: fatura_id nullable yap (avans / direkt tahsilat için)
ALTER TABLE tahsilatlar ALTER COLUMN fatura_id DROP NOT NULL;

-- Okul kitap şablonları (taleple ilişkisiz kalıcı kitap listesi)
CREATE TABLE IF NOT EXISTS okul_kitap_sablonlari (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  okul_id    uuid NOT NULL REFERENCES okullar(id) ON DELETE CASCADE,
  urun_id    uuid NOT NULL REFERENCES urunler(id) ON DELETE CASCADE,
  yil        int NOT NULL,
  adet       int NOT NULL DEFAULT 1,
  notlar     text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (okul_id, urun_id, yil)
);

ALTER TABLE okul_kitap_sablonlari ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sablonlar_all" ON okul_kitap_sablonlari;
CREATE POLICY "sablonlar_all" ON okul_kitap_sablonlari FOR ALL USING (true) WITH CHECK (true);
