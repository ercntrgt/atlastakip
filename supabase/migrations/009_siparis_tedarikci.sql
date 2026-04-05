-- Siparişlere doğrudan tedarikçi bağlantısı
ALTER TABLE yayinevi_siparisleri
  ADD COLUMN IF NOT EXISTS tedarikci_id uuid REFERENCES tedarikciler(id) ON DELETE SET NULL;
