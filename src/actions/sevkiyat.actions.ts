'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function getSevkiyatlar(durum?: string | null) {
  const supabase = await createClient()
  let query = supabase
    .from('sevkiyatlar')
    .select(`
      *,
      okullar (ad, sehir),
      sevkiyat_kalemleri (
        *,
        talep_kalemleri (
          istenen_adet,
          urunler (ad, urun_kodu)
        )
      )
    `)
    .order('created_at', { ascending: false })

  if (durum) query = query.eq('durum', durum as 'hazirlaniyor' | 'kargoya_verildi' | 'teslim_edildi' | 'iade')

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function createSevkiyat(params: {
  okul_id: string
  kargo_firmasi?: string
  takip_kodu?: string
  kargo_ucreti?: number
  notlar?: string
  kalemler: { talep_kalem_id: string; sevk_adet: number }[]
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: numara } = await supabase.rpc('sonraki_numara', { p_prefix: 'SEV' })

  const { data: sevkiyat, error: sevkError } = await supabase
    .from('sevkiyatlar')
    .insert({
      sevkiyat_no: numara ?? `SEV-${Date.now()}`,
      okul_id: params.okul_id,
      sevk_tarihi: new Date().toISOString().split('T')[0],
      kargo_firmasi: (params.kargo_firmasi as 'yurtici' | 'aras' | 'mng' | 'ptt' | 'surat' | 'diger') || null,
      takip_kodu: params.takip_kodu || null,
      kargo_ucreti: params.kargo_ucreti || null,
      notlar: params.notlar || null,
      durum: (params.takip_kodu ? 'kargoya_verildi' : 'hazirlaniyor') as 'kargoya_verildi' | 'hazirlaniyor',
      olusturan_id: user?.id || null,
    })
    .select()
    .single()

  if (sevkError) throw new Error(sevkError.message)

  if (params.kalemler.length > 0) {
    const { error: kalemError } = await supabase.from('sevkiyat_kalemleri').insert(
      params.kalemler.map((k) => ({
        sevkiyat_id: sevkiyat.id,
        talep_kalem_id: k.talep_kalem_id,
        sevk_adet: k.sevk_adet,
      }))
    )
    if (kalemError) throw new Error(kalemError.message)
  }

  // Kargoya verildi ise talep durumlarını güncelle
  if (params.takip_kodu) {
    for (const k of params.kalemler) {
      const { data: kalem } = await supabase
        .from('talep_kalemleri')
        .select('talep_id')
        .eq('id', k.talep_kalem_id)
        .single()

      if (kalem) {
        await supabase
          .from('talepler')
          .update({ durum: 'kargoya_verildi' })
          .eq('id', kalem.talep_id)
          .eq('durum', 'okul_icin_ayrildi')
      }
    }
  }

  revalidatePath('/sevkiyat')
  revalidatePath('/talepler')
  revalidatePath('/')
  return sevkiyat
}

export async function updateSevkiyat(id: string, params: {
  takip_kodu?: string
  kargo_firmasi?: string
  durum?: string
  teslim_tarihi?: string
  notlar?: string
}) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('sevkiyatlar')
    .update({
      takip_kodu: params.takip_kodu,
      kargo_firmasi: params.kargo_firmasi as 'yurtici' | 'aras' | 'mng' | 'ptt' | 'surat' | 'diger' | undefined,
      durum: params.durum as 'hazirlaniyor' | 'kargoya_verildi' | 'teslim_edildi' | 'iade' | undefined,
      teslim_tarihi: params.teslim_tarihi || undefined,
      notlar: params.notlar,
    })
    .eq('id', id)

  if (error) throw new Error(error.message)

  // Teslim edildi ise talep durumlarını güncelle
  if (params.durum === 'teslim_edildi') {
    const { data: kalemler } = await supabase
      .from('sevkiyat_kalemleri')
      .select('talep_kalem_id, talep_kalemleri(talep_id)')
      .eq('sevkiyat_id', id)

    for (const kalem of kalemler || []) {
      const talep_id = (kalem.talep_kalemleri as unknown as { talep_id: string } | null)?.talep_id
      if (talep_id) {
        await supabase
          .from('talepler')
          .update({ durum: 'teslim_edildi' })
          .eq('id', talep_id)
          .eq('durum', 'kargoya_verildi')
      }
    }
  }

  revalidatePath(`/sevkiyat/${id}`)
  revalidatePath('/sevkiyat')
  revalidatePath('/talepler')
}

export async function createDirektSevkiyat(params: {
  okul_id: string
  kargo_firmasi?: string
  takip_kodu?: string
  kargo_ucreti?: number
  notlar?: string
  urunler: { urun_id: string; adet: number }[]
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: numara } = await supabase.rpc('sonraki_numara', { p_prefix: 'SEV' })

  const { data: sevkiyat, error: sevkError } = await supabase
    .from('sevkiyatlar')
    .insert({
      sevkiyat_no: numara ?? `SEV-${Date.now()}`,
      okul_id: params.okul_id,
      sevk_tarihi: new Date().toISOString().split('T')[0],
      kargo_firmasi: (params.kargo_firmasi as 'yurtici' | 'aras' | 'mng' | 'ptt' | 'surat' | 'diger') || null,
      takip_kodu: params.takip_kodu || null,
      kargo_ucreti: params.kargo_ucreti || null,
      notlar: params.notlar || null,
      durum: (params.takip_kodu ? 'kargoya_verildi' : 'hazirlaniyor') as 'kargoya_verildi' | 'hazirlaniyor',
      olusturan_id: user?.id || null,
    })
    .select()
    .single()

  if (sevkError) throw new Error(sevkError.message)

  // Stok çıkış hareketleri oluştur (kargo_cikis)
  for (const u of params.urunler) {
    await supabase.from('stok_hareketleri').insert({
      urun_id: u.urun_id,
      hareket_tipi: 'kargo_cikis' as const,
      adet: u.adet,
      sevkiyat_id: sevkiyat.id,
      notlar: `Direkt sevkiyat: ${sevkiyat.sevkiyat_no}`,
      olusturan_id: user?.id || null,
    })
  }

  revalidatePath('/sevkiyat')
  revalidatePath('/depo')
  revalidatePath('/')
  return sevkiyat
}

export async function getFaturasizSevkiyatlar() {
  const supabase = await createClient()

  // Önce faturası olan sevkiyat ID'lerini al
  const { data: faturalanmislar } = await supabase
    .from('faturalar')
    .select('sevkiyat_id')
    .not('sevkiyat_id', 'is', null)

  const faturalanmisIdler = (faturalanmislar || [])
    .map((f) => f.sevkiyat_id)
    .filter((id): id is string => id !== null)

  let query = supabase
    .from('sevkiyatlar')
    .select('*, okullar(ad)')
    .eq('durum', 'teslim_edildi')
    .order('sevk_tarihi', { ascending: true })

  if (faturalanmisIdler.length > 0) {
    query = query.not('id', 'in', `(${faturalanmisIdler.join(',')})`)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}
