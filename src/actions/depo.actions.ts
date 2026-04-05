'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function stokGiris(params: {
  urun_id: string
  adet: number
  barkod_okuma?: string
  yayinevi_siparis_id?: string
  notlar?: string
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: hareket, error } = await supabase
    .from('stok_hareketleri')
    .insert({
      urun_id: params.urun_id,
      hareket_tipi: 'giris',
      adet: params.adet,
      barkod_okuma: params.barkod_okuma || null,
      yayinevi_siparis_id: params.yayinevi_siparis_id || null,
      notlar: params.notlar || null,
      olusturan_id: user?.id || null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)

  revalidatePath('/depo')
  revalidatePath('/')
  return hareket
}

export async function stokCikis(params: {
  urun_id: string
  adet: number
  talep_kalem_id?: string
  talep_id?: string
  sevkiyat_id?: string
  hareket_tipi: 'okul_ayirma' | 'kargo_cikis'
  notlar?: string
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: hareket, error } = await supabase
    .from('stok_hareketleri')
    .insert({
      urun_id: params.urun_id,
      hareket_tipi: params.hareket_tipi,
      adet: -params.adet, // Çıkış negatif
      talep_kalem_id: params.talep_kalem_id || null,
      talep_id: params.talep_id || null,
      sevkiyat_id: params.sevkiyat_id || null,
      notlar: params.notlar || null,
      olusturan_id: user?.id || null,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)

  revalidatePath('/depo')
  return hareket
}

export async function getStokHareketleri(urun_id?: string, limit = 50) {
  const supabase = await createClient()
  let query = supabase
    .from('stok_hareketleri')
    .select(`
      *,
      urunler (ad, urun_kodu, barkod),
      talepler (talep_no, okullar(ad))
    `)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (urun_id) query = query.eq('urun_id', urun_id)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function getStokAnlik(arama?: string) {
  const supabase = await createClient()
  let query = supabase
    .from('v_stok_anlik')
    .select('*')
    .order('ad')

  if (arama) {
    query = query.or(`ad.ilike.%${arama}%,urun_kodu.ilike.%${arama}%,barkod.ilike.%${arama}%`)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function getEslesmeyiBekleyenler() {
  const supabase = await createClient()

  // Önce eşleştirilmiş stok hareket ID'lerini al
  const { data: eslesmisler } = await supabase
    .from('eslesme_kayitlari')
    .select('stok_hareket_id')

  const eslesmisIdler = (eslesmisler || []).map((e) => e.stok_hareket_id)

  // Giriş hareketleri arasından eşleştirilmemiş olanlar
  let query = supabase
    .from('stok_hareketleri')
    .select(`
      *,
      urunler (id, ad, urun_kodu, barkod, yayinevleri(ad))
    `)
    .eq('hareket_tipi', 'giris')
    .gt('adet', 0)
    .order('created_at', { ascending: false })

  // Eşleşmiş olanları filtrele
  if (eslesmisIdler.length > 0) {
    query = query.not('id', 'in', `(${eslesmisIdler.join(',')})`)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function eslestir(params: {
  stok_hareket_id: string
  eslestirmeler: { talep_kalem_id: string; adet: number }[]
  ai_oneri?: boolean
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Eşleştirme kayıtları oluştur
  const { error: eslesmeError } = await supabase.from('eslesme_kayitlari').insert(
    params.eslestirmeler.map((e) => ({
      stok_hareket_id: params.stok_hareket_id,
      talep_kalem_id: e.talep_kalem_id,
      eslesen_adet: e.adet,
      ai_oneri: params.ai_oneri || false,
      onaylayan_id: user?.id || null,
    }))
  )
  if (eslesmeError) throw new Error(eslesmeError.message)

  // Stok hareketinden urun_id'yi al
  const { data: stokHareket } = await supabase
    .from('stok_hareketleri')
    .select('urun_id')
    .eq('id', params.stok_hareket_id)
    .single()

  if (!stokHareket) throw new Error('Stok hareketi bulunamadı')

  // Eşleştirilen talep kalemlerinin durumunu güncelle
  for (const e of params.eslestirmeler) {
    // Talep kaleminin talep_id'sini bul
    const { data: kalem } = await supabase
      .from('talep_kalemleri')
      .select('talep_id, istenen_adet, onaylanan_adet')
      .eq('id', e.talep_kalem_id)
      .single()

    if (kalem) {
      // Stok çıkış hareketi oluştur (okul_ayirma)
      await stokCikis({
        urun_id: stokHareket.urun_id,
        adet: e.adet,
        talep_kalem_id: e.talep_kalem_id,
        talep_id: kalem.talep_id,
        hareket_tipi: 'okul_ayirma',
        notlar: 'Eşleştirme ile ayrıldı',
      })

      // Talep durumunu güncelle
      await supabase
        .from('talepler')
        .update({ durum: 'okul_icin_ayrildi' })
        .eq('id', kalem.talep_id)
        .eq('durum', 'urun_bekleniyor')
    }
  }

  revalidatePath('/depo')
  revalidatePath('/talepler')
  revalidatePath('/')
}
