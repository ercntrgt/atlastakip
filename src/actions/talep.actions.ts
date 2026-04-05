'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { TalepDurumu } from '@/types/database.types'

export async function getTalepler(durum?: TalepDurumu | TalepDurumu[], okul_id?: string) {
  const supabase = await createClient()
  let query = supabase
    .from('talepler')
    .select(`
      *,
      okullar (id, ad, okul_kodu, sehir),
      talep_kalemleri (
        *,
        urunler (id, ad, urun_kodu, barkod, liste_fiyati, yayinevleri(ad)),
        setler (id, ad, set_kodu)
      )
    `)
    .order('created_at', { ascending: false })

  if (durum) {
    if (Array.isArray(durum)) {
      query = query.in('durum', durum)
    } else {
      query = query.eq('durum', durum)
    }
  }
  if (okul_id) query = query.eq('okul_id', okul_id)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function getTalep(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('talepler')
    .select(`
      *,
      okullar (id, ad, okul_kodu, sehir, yetkili_ad, yetkili_tel),
      talep_kalemleri (
        *,
        urunler (id, ad, urun_kodu, barkod, liste_fiyati, yayinevleri(ad, kod)),
        setler (id, ad, set_kodu)
      )
    `)
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data
}

interface TalepKalem {
  urun_id?: string
  set_id?: string
  istenen_adet: number
  birim_fiyat?: number
  iskonto_oran?: number
  toplam_tutar?: number
}

export async function createTalep(
  okul_id: string,
  kalemler: TalepKalem[],
  meta: { istenen_tarih?: string; aciklama?: string; notlar?: string }
) {
  const supabase = await createClient()

  // Talep numarası üret
  const { data: numara } = await supabase.rpc('sonraki_numara', { p_prefix: 'T' })

  const { data: talep, error: talepError } = await supabase
    .from('talepler')
    .insert({
      talep_no: numara ?? `T-${Date.now()}`,
      okul_id,
      durum: 'talep_alindi' as const,
      talep_tarihi: new Date().toISOString().split('T')[0],
      istenen_tarih: meta.istenen_tarih || null,
      aciklama: meta.aciklama || null,
      notlar: meta.notlar || null,
    })
    .select()
    .single()

  if (talepError) throw new Error(talepError.message)

  // Kalemleri ekle
  const kalemData = kalemler.map((k) => ({
    talep_id: talep.id,
    urun_id: k.urun_id || null,
    set_id: k.set_id || null,
    istenen_adet: k.istenen_adet,
    birim_fiyat: k.birim_fiyat || null,
    iskonto_oran: k.iskonto_oran || null,
    toplam_tutar: k.toplam_tutar || null,
  }))

  const { error: kalemError } = await supabase.from('talep_kalemleri').insert(kalemData)
  if (kalemError) throw new Error(kalemError.message)

  revalidatePath('/talepler')
  revalidatePath('/')
  return talep
}

export async function updateTalepDurum(id: string, yeni_durum: TalepDurumu, notlar?: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('talepler')
    .update({
      durum: yeni_durum,
      notlar: notlar || undefined,
    })
    .eq('id', id)

  if (error) throw new Error(error.message)
  revalidatePath(`/talepler/${id}`)
  revalidatePath('/talepler')
  revalidatePath('/')
}

export async function updateTalep(id: string, data: {
  aciklama?: string
  notlar?: string
  istenen_tarih?: string
}) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('talepler')
    .update({
      aciklama: data.aciklama,
      notlar: data.notlar,
      istenen_tarih: data.istenen_tarih || null,
    })
    .eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath(`/talepler/${id}`)
  revalidatePath('/talepler')
}

export async function deleteTalep(id: string) {
  const supabase = await createClient()
  // Önce kalemleri sil
  await supabase.from('talep_kalemleri').delete().eq('talep_id', id)
  const { error } = await supabase.from('talepler').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/talepler')
  revalidatePath('/')
}

export async function iptalTalep(id: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('talepler')
    .update({ durum: 'kapandi' as const, notlar: 'İptal edildi' })
    .eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath(`/talepler/${id}`)
  revalidatePath('/talepler')
  revalidatePath('/')
}

export async function addTalepKalemi(
  talep_id: string,
  urun_id: string,
  istenen_adet: number,
  birim_fiyat?: number
) {
  const supabase = await createClient()
  const { error } = await supabase.from('talep_kalemleri').insert({
    talep_id,
    urun_id,
    istenen_adet,
    birim_fiyat: birim_fiyat || null,
    toplam_tutar: birim_fiyat ? birim_fiyat * istenen_adet : null,
  })
  if (error) throw new Error(error.message)
  revalidatePath(`/talepler/${talep_id}`)
}

export async function removeTalepKalemi(kalem_id: string, talep_id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('talep_kalemleri').delete().eq('id', kalem_id)
  if (error) throw new Error(error.message)
  revalidatePath(`/talepler/${talep_id}`)
}

export async function getBekleyenTalepler() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('talepler')
    .select(`
      id, talep_no, durum, talep_tarihi,
      okullar (ad, sehir),
      talep_kalemleri (id)
    `)
    .eq('durum', 'talep_alindi')
    .order('talep_tarihi', { ascending: true })

  if (error) throw new Error(error.message)
  return data
}
