-- ============================================================
-- 003_rls_policies.sql
-- Row Level Security - 3 güvenilir kullanıcı için basit politika
-- ============================================================

-- RLS'yi aktif et
ALTER TABLE yayinevleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE urunler ENABLE ROW LEVEL SECURITY;
ALTER TABLE setler ENABLE ROW LEVEL SECURITY;
ALTER TABLE set_icerikleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE okullar ENABLE ROW LEVEL SECURITY;
ALTER TABLE iskonto_kurallari ENABLE ROW LEVEL SECURITY;
ALTER TABLE talepler ENABLE ROW LEVEL SECURITY;
ALTER TABLE talep_kalemleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE yayinevi_siparisleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE yayinevi_siparis_kalemleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE talep_siparis_baglanti ENABLE ROW LEVEL SECURITY;
ALTER TABLE stok_hareketleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE eslesme_kayitlari ENABLE ROW LEVEL SECURITY;
ALTER TABLE sevkiyatlar ENABLE ROW LEVEL SECURITY;
ALTER TABLE sevkiyat_kalemleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE faturalar ENABLE ROW LEVEL SECURITY;
ALTER TABLE tahsilatlar ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_sohbetleri ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_mesajlari ENABLE ROW LEVEL SECURITY;
ALTER TABLE sayac ENABLE ROW LEVEL SECURITY;

-- Authenticated kullanıcılar her şeye erişebilir (3 güvenilir kişi)
DO $$
DECLARE
  tablo TEXT;
  tablolar TEXT[] := ARRAY[
    'yayinevleri', 'urunler', 'setler', 'set_icerikleri',
    'okullar', 'iskonto_kurallari',
    'talepler', 'talep_kalemleri',
    'yayinevi_siparisleri', 'yayinevi_siparis_kalemleri', 'talep_siparis_baglanti',
    'stok_hareketleri', 'eslesme_kayitlari',
    'sevkiyatlar', 'sevkiyat_kalemleri',
    'faturalar', 'tahsilatlar',
    'agent_sohbetleri', 'agent_mesajlari',
    'sayac'
  ];
BEGIN
  FOREACH tablo IN ARRAY tablolar LOOP
    EXECUTE format(
      'CREATE POLICY "authenticated_full_access_%s" ON %s FOR ALL TO authenticated USING (true) WITH CHECK (true)',
      tablo, tablo
    );
  END LOOP;
END $$;

-- View'lar için güvenlik (view'lara doğrudan RLS uygulanamaz, underlying tablolar yeterli)
GRANT SELECT ON v_stok_anlik TO authenticated;
GRANT SELECT ON v_kritik_stok TO authenticated;
