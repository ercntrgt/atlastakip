-- ============================================================
-- 005_tedarikci.sql
-- Tedarikçi sistemi + kullanıcı profilleri
-- ============================================================

-- Tedarikçiler tablosu (ürünlerin asıl kaynağı / dağıtıcı)
CREATE TABLE IF NOT EXISTS tedarikciler (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad          text NOT NULL,
  kod         text NOT NULL UNIQUE,
  yetkili_ad  text,
  yetkili_tel text,
  yetkili_email text,
  adres       text,
  aktif       boolean NOT NULL DEFAULT true,
  notlar      text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Yayınevlerine tedarikçi bağlantısı (bir yayınevi bir tedarikçiden dağıtılabilir)
ALTER TABLE yayinevleri
  ADD COLUMN IF NOT EXISTS tedarikci_id uuid REFERENCES tedarikciler(id) ON DELETE SET NULL;

-- Ürünlere tedarikçi alanı (direkt tedarikçiden gelen ürünler)
ALTER TABLE urunler
  ADD COLUMN IF NOT EXISTS tedarikci_id uuid REFERENCES tedarikciler(id) ON DELETE SET NULL;

-- İskonto kurallarına tedarikçi kapsamı
ALTER TABLE iskonto_kurallari
  ADD COLUMN IF NOT EXISTS tedarikci_id uuid REFERENCES tedarikciler(id) ON DELETE CASCADE;

-- Kullanıcı profilleri (log'da isim göstermek için)
CREATE TABLE IF NOT EXISTS kullanici_profilleri (
  id         uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  ad_soyad   text,
  email      text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Yeni kullanıcı kaydında otomatik profil oluştur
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

-- Mevcut kullanıcılar için profil oluştur
INSERT INTO public.kullanici_profilleri (id, email, ad_soyad)
SELECT id, email, COALESCE(raw_user_meta_data->>'full_name', email)
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- RLS
ALTER TABLE tedarikciler ENABLE ROW LEVEL SECURITY;
ALTER TABLE kullanici_profilleri ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tedarikciler_all" ON tedarikciler FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "profiller_all" ON kullanici_profilleri FOR ALL USING (true) WITH CHECK (true);

-- updated_at trigger
CREATE TRIGGER set_tedarikciler_updated_at
  BEFORE UPDATE ON tedarikciler
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_kullanici_profilleri_updated_at
  BEFORE UPDATE ON kullanici_profilleri
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
