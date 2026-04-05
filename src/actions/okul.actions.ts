'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function getOkullar() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('okullar')
    .select('*')
    .eq('aktif', true)
    .order('ad')
  if (error) throw new Error(error.message)
  return data
}

export async function getOkul(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('okullar')
    .select(`
      *,
      iskonto_kurallari (
        *,
        yayinevleri (ad, kod),
        urunler (ad, urun_kodu)
      )
    `)
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data
}

// Okulun tüm taleplerini getir
export async function getOkulTalepler(okul_id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('talepler')
    .select(`
      id, talep_no, durum, talep_tarihi, istenen_tarih, notlar
    `)
    .eq('okul_id', okul_id)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw new Error(error.message)

  // Her talep için kalemleri ayrı çek
  const taleplerWithKalemler = await Promise.all(
    (data || []).map(async (talep) => {
      const { data: kalemler } = await supabase
        .from('talep_kalemleri')
        .select('id, istenen_adet, birim_fiyat, toplam_tutar, urunler(ad, urun_kodu), setler(ad, set_kodu)')
        .eq('talep_id', talep.id)
      return { ...talep, talep_kalemleri: kalemler || [] }
    })
  )
  return taleplerWithKalemler
}

// Okulun sevkiyatlarını getir
export async function getOkulSevkiyatlar(okul_id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('sevkiyatlar')
    .select(`
      id, sevkiyat_no, sevk_tarihi, teslim_tarihi, durum, kargo_firmasi, takip_kodu, kargo_ucreti, notlar,
      sevkiyat_kalemleri (
        sevk_adet,
        talep_kalemleri (
          istenen_adet,
          urunler (ad, urun_kodu)
        )
      )
    `)
    .eq('okul_id', okul_id)
    .order('created_at', { ascending: false })
    .limit(30)
  if (error) throw new Error(error.message)
  return data
}

// Okulun faturalarını getir
export async function getOkulFaturalar(okul_id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('faturalar')
    .select('id, fatura_no, fatura_tarihi, vade_tarihi, toplam_tutar, kdv_tutari, genel_toplam, durum, muhasebe_ref, notlar')
    .eq('okul_id', okul_id)
    .order('fatura_tarihi', { ascending: false })
    .limit(30)
  if (error) throw new Error(error.message)

  // Her fatura için tahsilatları ayrı çek
  const faturaWithTahsilatlar = await Promise.all(
    (data || []).map(async (fatura) => {
      const { data: tahsilatlar } = await supabase
        .from('tahsilatlar')
        .select('id, tutar, tahsilat_tarihi, durum')
        .eq('fatura_id', fatura.id)
      return { ...fatura, tahsilatlar: tahsilatlar || [] }
    })
  )
  return faturaWithTahsilatlar
}

// Okulun tahsilatlarını getir
export async function getOkulTahsilatlar(okul_id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tahsilatlar')
    .select('id, tahsilat_tarihi, tutar, odeme_yontemi, banka, durum, aciklama, fatura_id')
    .eq('okul_id', okul_id)
    .order('tahsilat_tarihi', { ascending: false })
    .limit(30)
  if (error) throw new Error(error.message)

  // Her tahsilat için fatura bilgisini ayrı çek
  const tahsilatWithFatura = await Promise.all(
    (data || []).map(async (t) => {
      let faturalar: { fatura_no: string; genel_toplam: number } | null = null
      if (t.fatura_id) {
        const { data: f } = await supabase
          .from('faturalar')
          .select('fatura_no, genel_toplam')
          .eq('id', t.fatura_id)
          .single()
        faturalar = f
      }
      return { ...t, faturalar }
    })
  )
  return tahsilatWithFatura
}

// Okulun yıl bazlı ürün özeti (kitap listesi)
export async function getOkulKitapListesi(okul_id: string) {
  const supabase = await createClient()

  // Önce okulun tüm taleplerini çek
  const { data: talepler } = await supabase
    .from('talepler')
    .select('id, talep_tarihi')
    .eq('okul_id', okul_id)
    .order('talep_tarihi', { ascending: false })

  if (!talepler || talepler.length === 0) return {}

  const talepIdler = talepler.map((t) => t.id)

  // Kalemleri ayrı çek
  const { data: kalemler } = await supabase
    .from('talep_kalemleri')
    .select('talep_id, istenen_adet, birim_fiyat, urunler(id, ad, urun_kodu, liste_fiyati, yayinevleri(ad, kod))')
    .in('talep_id', talepIdler)
    .not('urun_id', 'is', null)

  type UrunOzet = {
    urun_id: string; urun_ad: string; urun_kodu: string
    yayinevi: string; toplam_adet: number; son_fiyat: number | null; talep_sayisi: number
  }
  const yilGruplari = new Map<string, UrunOzet[]>()

  for (const kalem of kalemler || []) {
    const urun = kalem.urunler as unknown as {
      id: string; ad: string; urun_kodu: string; liste_fiyati: number
      yayinevleri: { ad: string; kod: string } | null
    } | null
    const talep = talepler.find((t) => t.id === kalem.talep_id)

    if (!urun || !talep) continue
    const yil = talep.talep_tarihi.substring(0, 4)
    if (!yilGruplari.has(yil)) yilGruplari.set(yil, [])

    const list = yilGruplari.get(yil)!
    const mevcut = list.find((u) => u.urun_id === urun.id)
    if (mevcut) {
      mevcut.toplam_adet += kalem.istenen_adet
      mevcut.talep_sayisi += 1
    } else {
      list.push({
        urun_id: urun.id,
        urun_ad: urun.ad,
        urun_kodu: urun.urun_kodu,
        yayinevi: urun.yayinevleri?.ad ?? '-',
        toplam_adet: kalem.istenen_adet,
        son_fiyat: kalem.birim_fiyat ?? urun.liste_fiyati,
        talep_sayisi: 1,
      })
    }
  }

  return Object.fromEntries(
    [...yilGruplari.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([yil, urunler]) => [yil, urunler.sort((a, b) => b.toplam_adet - a.toplam_adet)])
  )
}

export async function getOkulKitapSablonlari(okul_id: string, yil?: number) {
  const supabase = await createClient()
  let query = supabase
    .from('okul_kitap_sablonlari')
    .select('*, urunler(id, ad, urun_kodu, liste_fiyati, yayinevleri(ad, kod))')
    .eq('okul_id', okul_id)
    .order('yil', { ascending: false })
  if (yil) query = query.eq('yil', yil)
  const { data, error } = await query
  if (error) return []
  return data || []
}

export async function addKitapSablonu(okul_id: string, urun_id: string, adet: number, yil: number, notlar?: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('okul_kitap_sablonlari')
    .upsert({ okul_id, urun_id, adet, yil, notlar: notlar || null }, { onConflict: 'okul_id,urun_id,yil' })
  if (error) throw new Error(error.message)
  revalidatePath(`/okullar/${okul_id}/kitap-listesi`)
}

export async function removeKitapSablonu(id: string, okul_id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('okul_kitap_sablonlari').delete().eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath(`/okullar/${okul_id}/kitap-listesi`)
}

export async function createOkul(formData: FormData) {
  const supabase = await createClient()

  const ad = formData.get('ad') as string
  const okul_kodu = (ad.toUpperCase().replace(/\s+/g, '_').substring(0, 20)) + '_' + Date.now().toString().slice(-4)

  const { data, error } = await supabase.from('okullar').insert({
    okul_kodu,
    ad,
    aktif: true,
    sehir: (formData.get('sehir') as string) || null,
    ilce: (formData.get('ilce') as string) || null,
    adres: (formData.get('adres') as string) || null,
    yetkili_ad: (formData.get('yetkili_ad') as string) || null,
    yetkili_tel: (formData.get('yetkili_tel') as string) || null,
    yetkili_email: (formData.get('yetkili_email') as string) || null,
    whatsapp_tel: (formData.get('whatsapp_tel') as string) || null,
    vergi_no: (formData.get('vergi_no') as string) || null,
    vergi_dairesi: (formData.get('vergi_dairesi') as string) || null,
    fatura_tipi: (formData.get('fatura_tipi') as string) || 'e-fatura',
    odeme_vadesi_gun: parseInt((formData.get('odeme_vadesi_gun') as string) || '30'),
    notlar: (formData.get('notlar') as string) || null,
  }).select().single()

  if (error) throw new Error(error.message)
  revalidatePath('/okullar')
  return data
}

export async function updateOkul(id: string, formData: FormData) {
  const supabase = await createClient()

  const { error } = await supabase.from('okullar').update({
    ad: formData.get('ad') as string,
    sehir: (formData.get('sehir') as string) || null,
    ilce: (formData.get('ilce') as string) || null,
    adres: (formData.get('adres') as string) || null,
    yetkili_ad: (formData.get('yetkili_ad') as string) || null,
    yetkili_tel: (formData.get('yetkili_tel') as string) || null,
    yetkili_email: (formData.get('yetkili_email') as string) || null,
    whatsapp_tel: (formData.get('whatsapp_tel') as string) || null,
    vergi_no: (formData.get('vergi_no') as string) || null,
    vergi_dairesi: (formData.get('vergi_dairesi') as string) || null,
    fatura_tipi: (formData.get('fatura_tipi') as string) || 'e-fatura',
    odeme_vadesi_gun: parseInt((formData.get('odeme_vadesi_gun') as string) || '30'),
    notlar: (formData.get('notlar') as string) || null,
  }).eq('id', id)

  if (error) throw new Error(error.message)
  revalidatePath(`/okullar/${id}`)
  revalidatePath('/okullar')
}

export async function addIskontoKurali(okul_id: string, data: {
  yayinevi_id?: string
  urun_id?: string
  iskonto_oran?: number
  sabit_fiyat?: number
  notlar?: string
}) {
  const supabase = await createClient()
  const { error } = await supabase.from('iskonto_kurallari').insert({
    okul_id,
    aktif: true,
    yayinevi_id: data.yayinevi_id || null,
    urun_id: data.urun_id || null,
    iskonto_oran: data.iskonto_oran || null,
    sabit_fiyat: data.sabit_fiyat || null,
    iskonto_tipi: data.urun_id ? 'urun_ozel' : 'yuzde_sabit',
    notlar: data.notlar || null,
  })
  if (error) throw new Error(error.message)
  revalidatePath(`/okullar/${okul_id}`)
}

export async function deleteIskontoKurali(kural_id: string, okul_id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('iskonto_kurallari').delete().eq('id', kural_id)
  if (error) throw new Error(error.message)
  revalidatePath(`/okullar/${okul_id}`)
}
