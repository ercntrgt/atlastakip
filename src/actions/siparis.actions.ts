'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function getYayineviSiparisleri(durum?: string | null) {
  const supabase = await createClient()
  let query = supabase
    .from('yayinevi_siparisleri')
    .select(`
      *,
      yayinevleri (ad, kod, yetkili_ad, yetkili_email, tedarikciler(id, ad)),
      yayinevi_siparis_kalemleri (
        *,
        urunler (id, ad, urun_kodu, barkod)
      )
    `)
    .order('created_at', { ascending: false })

  if (durum) query = query.eq('durum', durum as 'acik' | 'kismi_geldi' | 'tamamlandi' | 'iptal')

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

export async function getTedarikciSiparisOzeti(tumDurumlar = false) {
  const supabase = await createClient()

  let query = supabase
    .from('yayinevi_siparisleri')
    .select(`
      id, siparis_no, siparis_tarihi, tahmini_gelis, durum,
      tedarikciler (id, ad),
      yayinevleri (ad, kod),
      yayinevi_siparis_kalemleri (
        istenen_adet, teslim_adet, alis_fiyati,
        urunler (id, ad, urun_kodu)
      )
    `)
    .order('siparis_tarihi', { ascending: false })

  if (!tumDurumlar) query = query.in('durum', ['acik', 'kismi_geldi'])

  const { data, error } = await query

  if (error) throw new Error(error.message)

  // Tedarikçi bazında grupla (siparişin kendi tedarikci_id'si)
  type SipKalem = { istenen_adet: number; teslim_adet: number | null; alis_fiyati: number | null; urunler: { id: string; ad: string; urun_kodu: string } | null }
  type SipYayinevi = { ad: string; kod: string }
  type Sip = { id: string; siparis_no: string; siparis_tarihi: string; tahmini_gelis: string | null; durum: string; tedarikciler: { id: string; ad: string } | null; yayinevleri: SipYayinevi | null; yayinevi_siparis_kalemleri: SipKalem[] }

  const gruplar = new Map<string, { tedarikci_id: string; tedarikci_ad: string; siparisler: Sip[] }>()

  for (const s of (data ?? []) as unknown as Sip[]) {
    const tedarikci = s.tedarikciler
    const key = tedarikci?.id ?? '__yok__'
    const ad = tedarikci?.ad ?? 'Tedarikçi Belirtilmemiş'
    if (!gruplar.has(key)) gruplar.set(key, { tedarikci_id: key, tedarikci_ad: ad, siparisler: [] })
    gruplar.get(key)!.siparisler.push(s)
  }

  return [...gruplar.values()].sort((a, b) => {
    if (a.tedarikci_id === '__yok__') return 1
    if (b.tedarikci_id === '__yok__') return -1
    return a.tedarikci_ad.localeCompare(b.tedarikci_ad)
  })
}

export async function getYayineviSiparis(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('yayinevi_siparisleri')
    .select(`
      *,
      tedarikciler (id, ad, yetkili_ad, yetkili_tel, yetkili_email),
      yayinevleri (ad, kod, yetkili_ad, yetkili_email, yetkili_tel),
      yayinevi_siparis_kalemleri (
        *,
        urunler (id, ad, urun_kodu, barkod, yayinevleri(ad)),
        talep_siparis_baglanti (
          adet,
          talep_kalemleri (
            id, istenen_adet,
            talepler (
              id, talep_no,
              okullar (id, ad, okul_kodu)
            )
          )
        )
      )
    `)
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function createYayineviSiparis(params: {
  yayinevi_id: string
  siparis_kanali?: string
  tahmini_gelis?: string
  notlar?: string
  kalemler: { urun_id: string; istenen_adet: number; alis_fiyati?: number }[]
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: numara } = await supabase.rpc('sonraki_numara', { p_prefix: 'YS' })

  const { data: siparis, error: siparisError } = await supabase
    .from('yayinevi_siparisleri')
    .insert({
      siparis_no: numara ?? `YS-${Date.now()}`,
      yayinevi_id: params.yayinevi_id,
      siparis_tarihi: new Date().toISOString().split('T')[0],
      durum: 'acik' as const,
      siparis_kanali: params.siparis_kanali || 'email',
      tahmini_gelis: params.tahmini_gelis || null,
      notlar: params.notlar || null,
      olusturan_id: user?.id || null,
    })
    .select()
    .single()

  if (siparisError) throw new Error(siparisError.message)

  const { error: kalemError } = await supabase.from('yayinevi_siparis_kalemleri').insert(
    params.kalemler.map((k) => ({
      siparis_id: siparis.id,
      urun_id: k.urun_id,
      istenen_adet: k.istenen_adet,
      alis_fiyati: k.alis_fiyati || null,
    }))
  )
  if (kalemError) throw new Error(kalemError.message)

  revalidatePath('/siparisler')
  return siparis
}

export async function updateSiparisDurum(id: string, durum: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('yayinevi_siparisleri')
    .update({ durum: durum as 'acik' | 'kismi_geldi' | 'tamamlandi' | 'iptal' })
    .eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath(`/siparisler/${id}`)
  revalidatePath('/siparisler')
}

export async function updateYayineviSiparis(id: string, data: {
  tahmini_gelis?: string
  siparis_kanali?: string
  notlar?: string
  tedarikci_id?: string | null
}) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('yayinevi_siparisleri')
    .update({
      tahmini_gelis: data.tahmini_gelis || null,
      siparis_kanali: data.siparis_kanali || undefined,
      notlar: data.notlar || null,
      tedarikci_id: data.tedarikci_id ?? undefined,
    })
    .eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath(`/siparisler/${id}`)
  revalidatePath('/siparisler')
}

export async function updateSiparisKalemTeslim(kalem_id: string, teslim_adet: number, siparis_id: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('yayinevi_siparis_kalemleri')
    .update({ teslim_adet: teslim_adet })
    .eq('id', kalem_id)
  if (error) throw new Error(error.message)
  revalidatePath(`/siparisler/${siparis_id}`)
  revalidatePath('/siparisler')
}

export async function deleteYayineviSiparis(id: string) {
  const supabase = await createClient()
  await supabase.from('yayinevi_siparis_kalemleri').delete().eq('siparis_id', id)
  const { error } = await supabase.from('yayinevi_siparisleri').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/siparisler')
}

// Talep kalemlerinden otomatik yayınevi siparişi oluştur
export async function taleptenSiparisOlustur(talep_kalem_ids: string[]) {
  const supabase = await createClient()

  // Kalemler + yayınevi bilgisini getir
  const { data: kalemler } = await supabase
    .from('talep_kalemleri')
    .select(`
      id, istenen_adet,
      urunler (id, yayinevi_id, yayinevleri(id, ad, kod))
    `)
    .in('id', talep_kalem_ids)

  if (!kalemler) return []

  // Yayınevi bazında grupla
  const gruplar = new Map<string, typeof kalemler>()
  for (const kalem of kalemler) {
    const yayinevi_id = (kalem.urunler as unknown as { yayinevi_id: string } | null)?.yayinevi_id
    if (!yayinevi_id) continue
    if (!gruplar.has(yayinevi_id)) gruplar.set(yayinevi_id, [])
    gruplar.get(yayinevi_id)!.push(kalem)
  }

  const olusturulan = []
  for (const [yayinevi_id, grup] of gruplar.entries()) {
    const siparis = await createYayineviSiparis({
      yayinevi_id,
      kalemler: grup.map((k) => ({
        urun_id: (k.urunler as unknown as { id: string }).id,
        istenen_adet: k.istenen_adet || 0,
      })),
    })
    olusturulan.push(siparis)
  }

  return olusturulan
}
