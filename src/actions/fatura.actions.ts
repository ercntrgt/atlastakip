'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function getFaturalar(durum?: string | null) {
  const supabase = await createClient()
  let query = supabase
    .from('faturalar')
    .select(`
      *,
      okullar (ad, sehir),
      sevkiyatlar (sevkiyat_no),
      tahsilatlar (tutar, tahsilat_tarihi, durum)
    `)
    .order('fatura_tarihi', { ascending: false })

  if (durum) query = query.eq('durum', durum as 'bekliyor' | 'kesildi' | 'iptal')

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export type FaturaKalem = {
  urun_id?: string
  aciklama?: string
  adet: number
  birim_fiyat: number
  iskonto_oran?: number   // % (0-100)
  iskonto_tutar?: number  // TL sabit (birim başına)
  kdv_oran?: number
}

function hesaplaSatirToplam(k: FaturaKalem): number {
  const kdvOran = k.kdv_oran ?? 0
  const brut = k.adet * k.birim_fiyat
  const iskontoTL = k.iskonto_tutar ? k.iskonto_tutar * k.adet : 0
  const iskontoYuzde = k.iskonto_oran ? brut * (k.iskonto_oran / 100) : 0
  const net = brut - iskontoTL - iskontoYuzde
  return net * (1 + kdvOran / 100)
}

export async function createFatura(params: {
  okul_id: string
  sevkiyat_id?: string
  talep_id?: string
  fatura_no: string
  fatura_tarihi: string
  vade_tarihi?: string
  toplam_tutar: number   // kalemsiz modda manuel girilir
  kdv_orani?: number     // kalemsiz modda
  muhasebe_ref?: string
  notlar?: string
  kalemler?: FaturaKalem[]
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let toplam_tutar = params.toplam_tutar
  let kdv_orani = params.kdv_orani ?? 0
  let kdv_tutari = toplam_tutar * (kdv_orani / 100)
  let genel_toplam = toplam_tutar + kdv_tutari

  // Kalem varsa toplamları kalemlerden hesapla
  if (params.kalemler && params.kalemler.length > 0) {
    genel_toplam = params.kalemler.reduce((sum, k) => sum + hesaplaSatirToplam(k), 0)
    // kdv dahil satır toplamlarından geriye hesap
    const brutToplam = params.kalemler.reduce((sum, k) => {
      const iskontoTL = k.iskonto_tutar ? k.iskonto_tutar * k.adet : 0
      const brut = k.adet * k.birim_fiyat
      const iskontoYuzde = k.iskonto_oran ? brut * (k.iskonto_oran / 100) : 0
      return sum + brut - iskontoTL - iskontoYuzde
    }, 0)
    toplam_tutar = brutToplam
    kdv_tutari = genel_toplam - brutToplam
    kdv_orani = brutToplam > 0 ? Math.round((kdv_tutari / brutToplam) * 100) : 0
  }

  const { data, error } = await supabase.from('faturalar').insert({
    fatura_no: params.fatura_no,
    okul_id: params.okul_id,
    sevkiyat_id: params.sevkiyat_id || null,
    talep_id: params.talep_id || null,
    fatura_tarihi: params.fatura_tarihi,
    vade_tarihi: params.vade_tarihi || null,
    toplam_tutar,
    kdv_orani,
    kdv_tutari,
    genel_toplam,
    durum: 'kesildi',
    muhasebe_ref: params.muhasebe_ref || null,
    notlar: params.notlar || null,
    olusturan_id: user?.id || null,
  }).select().single()

  if (error) throw new Error(error.message)

  // Kalemleri kaydet
  if (params.kalemler && params.kalemler.length > 0) {
    const kalemData = params.kalemler.map((k) => ({
      fatura_id: data.id,
      urun_id: k.urun_id || null,
      aciklama: k.aciklama || null,
      adet: k.adet,
      birim_fiyat: k.birim_fiyat,
      iskonto_oran: k.iskonto_oran ?? null,
      iskonto_tutar: k.iskonto_tutar ?? null,
      kdv_oran: k.kdv_oran ?? 0,
      satir_toplam: hesaplaSatirToplam(k),
    }))
    await supabase.from('fatura_kalemleri').insert(kalemData)
  }

  // İlgili talebi faturalandı olarak işaretle
  if (params.talep_id) {
    await supabase
      .from('talepler')
      .update({ durum: 'fatura_kesildi' })
      .eq('id', params.talep_id)
      .in('durum', ['teslim_edildi', 'faturalanmadi'])
  }

  revalidatePath('/fatura')
  revalidatePath('/')
  return data
}

export async function getFatura(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('faturalar')
    .select(`
      *,
      okullar (id, ad, sehir),
      fatura_kalemleri (*, urunler (id, ad, urun_kodu, liste_fiyati))
    `)
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function updateFatura(id: string, params: {
  fatura_no: string
  fatura_tarihi: string
  vade_tarihi?: string
  durum: 'bekliyor' | 'kesildi' | 'iptal'
  muhasebe_ref?: string
  notlar?: string
  kalemler?: FaturaKalem[]
}) {
  const supabase = await createClient()

  let toplam_tutar = 0
  let kdv_orani = 0
  let kdv_tutari = 0
  let genel_toplam = 0

  if (params.kalemler && params.kalemler.length > 0) {
    genel_toplam = params.kalemler.reduce((sum, k) => sum + hesaplaSatirToplam(k), 0)
    const brutToplam = params.kalemler.reduce((sum, k) => {
      const iskontoTL = k.iskonto_tutar ? k.iskonto_tutar * k.adet : 0
      const brut = k.adet * k.birim_fiyat
      const iskontoYuzde = k.iskonto_oran ? brut * (k.iskonto_oran / 100) : 0
      return sum + brut - iskontoTL - iskontoYuzde
    }, 0)
    toplam_tutar = brutToplam
    kdv_tutari = genel_toplam - brutToplam
    kdv_orani = brutToplam > 0 ? Math.round((kdv_tutari / brutToplam) * 100) : 0
  } else {
    // Mevcut kalemler silinmeyecek, sadece header güncelleniyor
    const { data: mevcut } = await supabase
      .from('faturalar')
      .select('toplam_tutar, kdv_orani, kdv_tutari, genel_toplam')
      .eq('id', id)
      .single()
    toplam_tutar = mevcut?.toplam_tutar ?? 0
    kdv_orani = mevcut?.kdv_orani ?? 0
    kdv_tutari = mevcut?.kdv_tutari ?? 0
    genel_toplam = mevcut?.genel_toplam ?? 0
  }

  const { error } = await supabase.from('faturalar').update({
    fatura_no: params.fatura_no,
    fatura_tarihi: params.fatura_tarihi,
    vade_tarihi: params.vade_tarihi || null,
    durum: params.durum,
    muhasebe_ref: params.muhasebe_ref || null,
    notlar: params.notlar || null,
    toplam_tutar,
    kdv_orani,
    kdv_tutari,
    genel_toplam,
  }).eq('id', id)

  if (error) throw new Error(error.message)

  // Kalemleri güncelle: önce sil, sonra yeniden ekle
  if (params.kalemler !== undefined) {
    await supabase.from('fatura_kalemleri').delete().eq('fatura_id', id)
    if (params.kalemler.length > 0) {
      const kalemData = params.kalemler.map((k) => ({
        fatura_id: id,
        urun_id: k.urun_id || null,
        aciklama: k.aciklama || null,
        adet: k.adet,
        birim_fiyat: k.birim_fiyat,
        iskonto_oran: k.iskonto_oran ?? null,
        iskonto_tutar: k.iskonto_tutar ?? null,
        kdv_oran: k.kdv_oran ?? 0,
        satir_toplam: hesaplaSatirToplam(k),
      }))
      await supabase.from('fatura_kalemleri').insert(kalemData)
    }
  }

  revalidatePath(`/fatura/${id}/duzenle`)
  revalidatePath('/fatura')
  revalidatePath('/')
}

export async function addTahsilat(params: {
  fatura_id: string
  okul_id: string
  tahsilat_tarihi: string
  tutar: number
  odeme_yontemi: string
  banka?: string
  aciklama?: string
  muhasebe_ref?: string
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data, error } = await supabase.from('tahsilatlar').insert({
    fatura_id: params.fatura_id,
    okul_id: params.okul_id,
    tahsilat_tarihi: params.tahsilat_tarihi,
    tutar: params.tutar,
    odeme_yontemi: params.odeme_yontemi,
    durum: 'bekliyor' as const,
    banka: params.banka || null,
    aciklama: params.aciklama || null,
    muhasebe_ref: params.muhasebe_ref || null,
    olusturan_id: user?.id || null,
  }).select().single()

  if (error) throw new Error(error.message)

  // Fatura tamamen tahsil edildi mi kontrol et
  const { data: fatura } = await supabase
    .from('faturalar')
    .select('genel_toplam')
    .eq('id', params.fatura_id)
    .single()

  const { data: tahsilatlar } = await supabase
    .from('tahsilatlar')
    .select('tutar')
    .eq('fatura_id', params.fatura_id)

  const toplam_tahsilat = (tahsilatlar || []).reduce((sum, t) => sum + t.tutar, 0)

  if (fatura && toplam_tahsilat >= fatura.genel_toplam) {
    // İlgili talebi kapat
    const { data: faturaBilgi } = await supabase
      .from('faturalar')
      .select('talep_id')
      .eq('id', params.fatura_id)
      .single()

    if (faturaBilgi?.talep_id) {
      await supabase
        .from('talepler')
        .update({ durum: 'kapandi' })
        .eq('id', faturaBilgi.talep_id)
    }
  }

  revalidatePath('/tahsilat')
  revalidatePath('/fatura')
  revalidatePath('/')
  return data
}

export async function addDirektTahsilat(params: {
  okul_id: string
  tahsilat_tarihi: string
  tutar: number
  odeme_yontemi: string
  banka?: string
  aciklama?: string
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { error } = await supabase.from('tahsilatlar').insert({
    fatura_id: null,
    okul_id: params.okul_id,
    tahsilat_tarihi: params.tahsilat_tarihi,
    tutar: params.tutar,
    odeme_yontemi: params.odeme_yontemi,
    durum: 'bekliyor' as const,
    banka: params.banka || null,
    aciklama: params.aciklama || null,
    olusturan_id: user?.id || null,
  })

  if (error) throw new Error(error.message)
  revalidatePath('/tahsilat')
  revalidatePath('/')
}

export async function getTahsilatlar(okul_id?: string) {
  const supabase = await createClient()
  let query = supabase
    .from('tahsilatlar')
    .select(`
      *,
      okullar (ad),
      faturalar (fatura_no, genel_toplam)
    `)
    .order('tahsilat_tarihi', { ascending: false })

  if (okul_id) query = query.eq('okul_id', okul_id)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function getTahsilatBekleyenFaturalar() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('faturalar')
    .select(`
      *,
      okullar (ad, sehir),
      tahsilatlar (tutar)
    `)
    .eq('durum', 'kesildi')
    .order('vade_tarihi', { ascending: true })

  if (error) throw new Error(error.message)
  return data
}
