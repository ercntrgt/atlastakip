'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function getUrunler(yayinevi_id?: string, seviye?: string, tedarikci_id?: string) {
  const supabase = await createClient()
  let query = supabase
    .from('urunler')
    .select('*, yayinevleri(ad, kod)')
    .eq('aktif', true)
    .order('ad')

  if (yayinevi_id) query = query.eq('yayinevi_id', yayinevi_id)
  if (seviye) query = query.eq('seviye', seviye)
  if (tedarikci_id) query = query.eq('tedarikci_id', tedarikci_id)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function getUrun(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('urunler')
    .select('*, yayinevleri(ad, kod)')
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function getUrunByBarkod(barkod: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('urunler')
    .select('*, yayinevleri(ad, kod)')
    .or(`barkod.eq.${barkod},isbn.eq.${barkod}`)
    .single()
  if (error) return null
  return data
}

export async function createUrun(formData: FormData) {
  const supabase = await createClient()

  const ad = formData.get('ad') as string
  const yayinevi_id = formData.get('yayinevi_id') as string

  // Otomatik ürün kodu üret
  const { data: yayinevi } = await supabase
    .from('yayinevleri')
    .select('kod')
    .eq('id', yayinevi_id)
    .single()

  const urun_kodu = `${yayinevi?.kod || 'GENEL'}-${Date.now().toString().slice(-6)}`

  const { data, error } = await supabase.from('urunler').insert({
    urun_kodu,
    ad,
    yayinevi_id,
    tedarikci_id: (formData.get('tedarikci_id') as string) || null,
    aktif: true,
    para_birimi: 'TRY',
    barkod: (formData.get('barkod') as string) || null,
    isbn: (formData.get('isbn') as string) || null,
    seviye: (formData.get('seviye') as string) || null,
    ders: (formData.get('ders') as string) || null,
    liste_fiyati: parseFloat(formData.get('liste_fiyati') as string) || 0,
    kdv_orani: parseFloat(formData.get('kdv_orani') as string) || 0,
    kritik_stok: parseInt(formData.get('kritik_stok') as string) || 3,
    aciklama: (formData.get('aciklama') as string) || null,
  }).select().single()

  if (error) throw new Error(error.message)
  revalidatePath('/urunler')
  return data
}

export async function updateUrun(id: string, formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase.from('urunler').update({
    ad: formData.get('ad') as string,
    yayinevi_id: formData.get('yayinevi_id') as string,
    tedarikci_id: (formData.get('tedarikci_id') as string) || null,
    barkod: (formData.get('barkod') as string) || null,
    isbn: (formData.get('isbn') as string) || null,
    seviye: (formData.get('seviye') as string) || null,
    ders: (formData.get('ders') as string) || null,
    liste_fiyati: parseFloat(formData.get('liste_fiyati') as string) || 0,
    kdv_orani: parseFloat(formData.get('kdv_orani') as string) || 0,
    kritik_stok: parseInt(formData.get('kritik_stok') as string) || 3,
    aciklama: (formData.get('aciklama') as string) || null,
  }).eq('id', id)

  if (error) throw new Error(error.message)
  revalidatePath('/urunler')
  revalidatePath(`/urunler/${id}`)
}

export async function getYayinevleri() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('yayinevleri')
    .select('*, tedarikciler(id, ad)')
    .eq('aktif', true)
    .order('ad')
  if (error) throw new Error(error.message)
  return data
}

// Setler
export async function getSetler() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('setler')
    .select('*, yayinevleri(ad), set_icerikleri(adet, urunler(ad, urun_kodu, liste_fiyati))')
    .eq('aktif', true)
    .order('ad')
  if (error) throw new Error(error.message)
  return data
}

export async function createSet(formData: FormData, urunler: { urun_id: string; adet: number }[]) {
  const supabase = await createClient()

  const { data: set, error: setError } = await supabase.from('setler').insert({
    set_kodu: 'SET-' + Date.now().toString().slice(-6),
    ad: formData.get('ad') as string,
    aktif: true,
    seviye: (formData.get('seviye') as string) || null,
    ders: (formData.get('ders') as string) || null,
    yayinevi_id: (formData.get('yayinevi_id') as string) || null,
    notlar: (formData.get('notlar') as string) || null,
  }).select().single()

  if (setError) throw new Error(setError.message)

  if (urunler.length > 0) {
    const { error: icerikError } = await supabase.from('set_icerikleri').insert(
      urunler.map((u, i) => ({
        set_id: set.id,
        urun_id: u.urun_id,
        adet: u.adet,
        zorunlu: true,
        sira: i,
      }))
    )
    if (icerikError) throw new Error(icerikError.message)
  }

  revalidatePath('/urunler/setler')
  return set
}

export async function getStokOzet(urun_id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('v_stok_anlik')
    .select('*')
    .eq('urun_id', urun_id)
    .single()
  if (error) return null
  return data
}
