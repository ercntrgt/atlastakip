'use server'

import { createClient } from '@/lib/supabase/server'

export type LogKaydi = {
  id: string
  tarih: string
  tur: string
  baslik: string
  detay: string
  kullanici?: string
  ilgili_id?: string
  ilgili_url?: string
}

async function getKullaniciAdi(supabase: ReturnType<typeof createClient>, userId: string | null): Promise<string> {
  if (!userId) return 'Sistem'
  try {
    const { data } = await supabase
      .from('kullanici_profilleri')
      .select('ad_soyad, email')
      .eq('id', userId)
      .single()
    return data?.ad_soyad || data?.email || 'Bilinmeyen Kullanıcı'
  } catch {
    return 'Bilinmeyen'
  }
}

// Kullanıcı ID'lerini toplu al
async function getKullaniciAdlari(supabase: ReturnType<typeof createClient>, ids: (string | null)[]): Promise<Map<string, string>> {
  const benzersizIds = [...new Set(ids.filter((id): id is string => id !== null))]
  if (benzersizIds.length === 0) return new Map()

  try {
    const { data, error } = await supabase
      .from('kullanici_profilleri')
      .select('id, ad_soyad, email')
      .in('id', benzersizIds)

    if (error) return new Map()

    const map = new Map<string, string>()
    for (const p of data || []) {
      map.set(p.id, p.ad_soyad || p.email || 'Bilinmeyen')
    }
    return map
  } catch {
    return new Map()
  }
}

export async function getIslemLoglari(limit = 100): Promise<LogKaydi[]> {
  const supabase = createClient()

  const [talepler, siparisler, sevkiyatlar, faturalar, tahsilatlar, stoklar] = await Promise.all([
    // Son talepler
    supabase
      .from('talepler')
      .select('id, talep_no, durum, created_at, updated_at, olusturan_id, okullar(ad)')
      .order('updated_at', { ascending: false })
      .limit(50),

    // Son yayınevi siparişleri
    supabase
      .from('yayinevi_siparisleri')
      .select('id, siparis_no, durum, created_at, updated_at, olusturan_id, yayinevleri(ad)')
      .order('updated_at', { ascending: false })
      .limit(30),

    // Son sevkiyatlar
    supabase
      .from('sevkiyatlar')
      .select('id, sevkiyat_no, durum, created_at, updated_at, olusturan_id, okullar(ad)')
      .order('updated_at', { ascending: false })
      .limit(30),

    // Son faturalar
    supabase
      .from('faturalar')
      .select('id, fatura_no, durum, genel_toplam, created_at, updated_at, olusturan_id, okullar(ad)')
      .order('updated_at', { ascending: false })
      .limit(30),

    // Son tahsilatlar
    supabase
      .from('tahsilatlar')
      .select('id, tahsilat_tarihi, tutar, odeme_yontemi, created_at, olusturan_id, okullar(ad), faturalar(fatura_no)')
      .order('created_at', { ascending: false })
      .limit(30),

    // Son stok hareketleri
    supabase
      .from('stok_hareketleri')
      .select('id, hareket_tipi, adet, created_at, notlar, olusturan_id, urunler(ad, urun_kodu)')
      .order('created_at', { ascending: false })
      .limit(50),
  ])

  // Tüm olusturan_id'leri topla ve adları getir
  const tumKullaniciIds: (string | null)[] = [
    ...(talepler.data || []).map((t) => (t as unknown as { olusturan_id: string | null }).olusturan_id),
    ...(siparisler.data || []).map((s) => (s as unknown as { olusturan_id: string | null }).olusturan_id),
    ...(sevkiyatlar.data || []).map((s) => (s as unknown as { olusturan_id: string | null }).olusturan_id),
    ...(faturalar.data || []).map((f) => (f as unknown as { olusturan_id: string | null }).olusturan_id),
    ...(tahsilatlar.data || []).map((t) => (t as unknown as { olusturan_id: string | null }).olusturan_id),
    ...(stoklar.data || []).map((h) => (h as unknown as { olusturan_id: string | null }).olusturan_id),
  ]
  const kullaniciAdlari = await getKullaniciAdlari(supabase, tumKullaniciIds)

  const loglar: LogKaydi[] = []

  // Talepler
  const DURUM_ETIKET: Record<string, string> = {
    talep_alindi: 'Talep Alındı', siparis_acildi: 'Sipariş Açıldı',
    urun_bekleniyor: 'Ürün Bekleniyor', urun_geldi: 'Ürün Geldi',
    okul_icin_ayrildi: 'Okul İçin Ayrıldı', kargoya_verildi: 'Kargoya Verildi',
    teslim_edildi: 'Teslim Edildi', faturalanmadi: 'Faturalanmadı',
    fatura_kesildi: 'Fatura Kesildi', tahsilat_bekleniyor: 'Tahsilat Bekleniyor',
    tahsil_edildi: 'Tahsil Edildi', kapandi: 'Kapandı',
  }

  for (const t of talepler.data || []) {
    const okul = (t as unknown as { okullar: { ad: string } | null }).okullar
    const olusturanId = (t as unknown as { olusturan_id: string | null }).olusturan_id
    loglar.push({
      id: `talep_${t.id}_${t.updated_at}`,
      tarih: t.updated_at ?? t.created_at,
      tur: 'Talep',
      baslik: `${t.talep_no} — ${DURUM_ETIKET[t.durum] ?? t.durum}`,
      detay: okul?.ad ?? '',
      kullanici: olusturanId ? kullaniciAdlari.get(olusturanId) : undefined,
      ilgili_id: t.id,
      ilgili_url: `/talepler/${t.id}`,
    })
  }

  // Siparişler
  const SIPARIS_DURUM: Record<string, string> = { acik: 'Açık', kismi_geldi: 'Kısmi Geldi', tamamlandi: 'Tamamlandı', iptal: 'İptal' }
  for (const s of siparisler.data || []) {
    const yayinevi = (s as unknown as { yayinevleri: { ad: string } | null }).yayinevleri
    const olusturanId = (s as unknown as { olusturan_id: string | null }).olusturan_id
    loglar.push({
      id: `siparis_${s.id}_${s.updated_at}`,
      tarih: s.updated_at ?? s.created_at,
      tur: 'Sipariş',
      baslik: `${s.siparis_no} — ${SIPARIS_DURUM[s.durum] ?? s.durum}`,
      detay: yayinevi?.ad ?? '',
      kullanici: olusturanId ? kullaniciAdlari.get(olusturanId) : undefined,
      ilgili_id: s.id,
      ilgili_url: `/siparisler/${s.id}`,
    })
  }

  // Sevkiyatlar
  const SEVK_DURUM: Record<string, string> = { hazirlaniyor: 'Hazırlanıyor', kargoya_verildi: 'Kargoya Verildi', teslim_edildi: 'Teslim Edildi', iade: 'İade' }
  for (const sev of sevkiyatlar.data || []) {
    const okul = (sev as unknown as { okullar: { ad: string } | null }).okullar
    const olusturanId = (sev as unknown as { olusturan_id: string | null }).olusturan_id
    loglar.push({
      id: `sevk_${sev.id}_${sev.updated_at}`,
      tarih: sev.updated_at ?? sev.created_at,
      tur: 'Sevkiyat',
      baslik: `${sev.sevkiyat_no} — ${SEVK_DURUM[sev.durum] ?? sev.durum}`,
      detay: okul?.ad ?? '',
      kullanici: olusturanId ? kullaniciAdlari.get(olusturanId) : undefined,
      ilgili_id: sev.id,
      ilgili_url: `/sevkiyat/${sev.id}`,
    })
  }

  // Faturalar
  const FAT_DURUM: Record<string, string> = { bekliyor: 'Bekliyor', kesildi: 'Kesildi', iptal: 'İptal' }
  for (const f of faturalar.data || []) {
    const okul = (f as unknown as { okullar: { ad: string } | null }).okullar
    const olusturanId = (f as unknown as { olusturan_id: string | null }).olusturan_id
    loglar.push({
      id: `fatura_${f.id}_${f.updated_at}`,
      tarih: f.updated_at ?? f.created_at,
      tur: 'Fatura',
      baslik: `${f.fatura_no} — ${FAT_DURUM[f.durum ?? ''] ?? f.durum}`,
      detay: `${okul?.ad ?? ''} · ${f.genel_toplam ? new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(f.genel_toplam) : ''}`,
      kullanici: olusturanId ? kullaniciAdlari.get(olusturanId) : undefined,
      ilgili_id: f.id,
      ilgili_url: `/fatura`,
    })
  }

  // Tahsilatlar
  for (const t of tahsilatlar.data || []) {
    const okul = (t as unknown as { okullar: { ad: string } | null }).okullar
    const fatura = (t as unknown as { faturalar: { fatura_no: string } | null }).faturalar
    const olusturanId = (t as unknown as { olusturan_id: string | null }).olusturan_id
    loglar.push({
      id: `tahsilat_${t.id}`,
      tarih: t.created_at,
      tur: 'Tahsilat',
      baslik: `${new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(t.tutar)} tahsilat`,
      detay: `${okul?.ad ?? ''} · ${fatura?.fatura_no ?? ''} · ${t.odeme_yontemi ?? ''}`,
      kullanici: olusturanId ? kullaniciAdlari.get(olusturanId) : undefined,
      ilgili_id: t.id,
      ilgili_url: `/tahsilat`,
    })
  }

  // Stok Hareketleri
  const STOK_TUR: Record<string, string> = {
    giris: 'Stok Girişi', okul_ayirma: 'Okul Ayırma',
    kargo_cikis: 'Kargo Çıkışı', iade_giris: 'İade Girişi', duzeltme: 'Stok Düzeltme',
  }
  for (const h of stoklar.data || []) {
    const urun = (h as unknown as { urunler: { ad: string; urun_kodu: string } | null }).urunler
    const olusturanId = (h as unknown as { olusturan_id: string | null }).olusturan_id
    loglar.push({
      id: `stok_${h.id}`,
      tarih: h.created_at,
      tur: 'Stok',
      baslik: `${STOK_TUR[h.hareket_tipi] ?? h.hareket_tipi} — ${urun?.ad ?? urun?.urun_kodu ?? 'Bilinmeyen'}`,
      detay: `${h.adet > 0 ? '+' : ''}${h.adet} adet${h.notlar ? ` · ${h.notlar}` : ''}`,
      kullanici: olusturanId ? kullaniciAdlari.get(olusturanId) : undefined,
      ilgili_url: `/depo`,
    })
  }

  // Tarihe göre sırala (en yeni önce)
  loglar.sort((a, b) => new Date(b.tarih).getTime() - new Date(a.tarih).getTime())

  return loglar.slice(0, limit)
}
