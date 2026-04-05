'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function getYayinevleri() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('yayinevleri')
    .select('*, tedarikciler(ad, kod)')
    .order('ad')
  if (error) throw new Error(error.message)
  return data
}

export async function getYayinevi(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('yayinevleri')
    .select('*, tedarikciler(ad, kod)')
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function createYayinevi(formData: FormData) {
  const supabase = await createClient()

  const ad = formData.get('ad') as string
  const kod = (formData.get('kod') as string) || ad.toUpperCase().replace(/\s+/g, '_').substring(0, 10)

  const { data, error } = await supabase.from('yayinevleri').insert({
    ad,
    kod,
    aktif: true,
    tedarikci_id: (formData.get('tedarikci_id') as string) || null,
    yetkili_ad: (formData.get('yetkili_ad') as string) || null,
    yetkili_tel: (formData.get('yetkili_tel') as string) || null,
    yetkili_email: (formData.get('yetkili_email') as string) || null,
    adres: (formData.get('adres') as string) || null,
    notlar: (formData.get('notlar') as string) || null,
  }).select().single()

  if (error) throw new Error(error.message)
  revalidatePath('/yayinevleri')
  return data
}

export async function updateYayinevi(id: string, formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase.from('yayinevleri').update({
    ad: formData.get('ad') as string,
    kod: (formData.get('kod') as string) || undefined,
    tedarikci_id: (formData.get('tedarikci_id') as string) || null,
    yetkili_ad: (formData.get('yetkili_ad') as string) || null,
    yetkili_tel: (formData.get('yetkili_tel') as string) || null,
    yetkili_email: (formData.get('yetkili_email') as string) || null,
    adres: (formData.get('adres') as string) || null,
    notlar: (formData.get('notlar') as string) || null,
    aktif: formData.get('aktif') !== 'false',
  }).eq('id', id)

  if (error) throw new Error(error.message)
  revalidatePath(`/yayinevleri/${id}`)
  revalidatePath('/yayinevleri')
}
