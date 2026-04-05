'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function getTedarikciler() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tedarikciler')
    .select('*')
    .order('ad')
  if (error) throw new Error(error.message)
  return data
}

export async function getTedarikci(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tedarikciler')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function createTedarikci(formData: FormData) {
  const supabase = await createClient()
  const ad = formData.get('ad') as string
  const kod = (formData.get('kod') as string) || ad.toUpperCase().replace(/\s+/g, '_').substring(0, 10)

  const { data, error } = await supabase.from('tedarikciler').insert({
    ad,
    kod,
    aktif: true,
    yetkili_ad: (formData.get('yetkili_ad') as string) || null,
    yetkili_tel: (formData.get('yetkili_tel') as string) || null,
    yetkili_email: (formData.get('yetkili_email') as string) || null,
    adres: (formData.get('adres') as string) || null,
    notlar: (formData.get('notlar') as string) || null,
  }).select().single()

  if (error) throw new Error(error.message)
  revalidatePath('/tedarikciler')
  return data
}

export async function updateTedarikci(id: string, formData: FormData) {
  const supabase = await createClient()
  const { error } = await supabase.from('tedarikciler').update({
    ad: formData.get('ad') as string,
    kod: (formData.get('kod') as string) || undefined,
    yetkili_ad: (formData.get('yetkili_ad') as string) || null,
    yetkili_tel: (formData.get('yetkili_tel') as string) || null,
    yetkili_email: (formData.get('yetkili_email') as string) || null,
    adres: (formData.get('adres') as string) || null,
    notlar: (formData.get('notlar') as string) || null,
    aktif: formData.get('aktif') !== 'false',
  }).eq('id', id)

  if (error) throw new Error(error.message)
  revalidatePath(`/tedarikciler/${id}`)
  revalidatePath('/tedarikciler')
}

export async function getTedarikciSiparisler(tedarikci_id: string) {
  const supabase = await createClient()

  // Önce bu tedarikçiye bağlı yayınevlerinin id'lerini bul
  const { data: yayinevleri } = await supabase
    .from('yayinevleri')
    .select('id')
    .eq('tedarikci_id', tedarikci_id)

  if (!yayinevleri || yayinevleri.length === 0) return []

  const yayinevi_ids = yayinevleri.map((y) => y.id)

  const { data, error } = await supabase
    .from('yayinevi_siparisleri')
    .select(`
      id, siparis_no, siparis_tarihi, tahmini_gelis, durum,
      yayinevleri (ad, kod),
      yayinevi_siparis_kalemleri (
        id, istenen_adet, teslim_adet, alis_fiyati,
        urunler (id, ad, urun_kodu)
      )
    `)
    .in('yayinevi_id', yayinevi_ids)
    .order('siparis_tarihi', { ascending: false })
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getTedarikciUrunler(tedarikci_id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('urunler')
    .select('*, yayinevleri(ad, kod)')
    .eq('tedarikci_id', tedarikci_id)
    .eq('aktif', true)
    .order('ad')
  if (error) throw new Error(error.message)
  return data
}
