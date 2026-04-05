import { createServiceClient } from '@/lib/supabase/server'
import type { TalepDurumu } from '@/types/database.types'

type ToolInput = Record<string, unknown>

export async function handleToolCall(toolName: string, input: ToolInput): Promise<unknown> {
  const supabase = createServiceClient()

  switch (toolName) {
    case 'get_pending_orders': {
      let query = supabase
        .from('talep_kalemleri')
        .select(`
          id, istenen_adet,
          talepler!inner (talep_no, talep_tarihi, durum,
            okullar (ad, okul_kodu, sehir)),
          urunler (urun_kodu, ad,
            yayinevleri (ad, kod))
        `)
        .eq('talepler.durum', 'talep_alindi')
        .order('talepler(talep_tarihi)', { ascending: true })
        .limit(30)

      if (input.okul_kodu) {
        query = query.ilike('talepler.okullar.okul_kodu', `%${input.okul_kodu}%`)
      }

      const { data, error } = await query
      if (error) return { hata: error.message }

      return {
        toplam: data?.length ?? 0,
        mesaj: data?.length === 0 ? 'Bekleyen talep yok.' : `${data?.length} talep kalemi yayınevine sipariş açılmayı bekliyor.`,
        kalemler: data,
      }
    }

    case 'get_stock': {
      const { data, error } = await supabase
        .from('v_stok_anlik')
        .select('*')
        .or(`ad.ilike.%${input.arama}%,urun_kodu.ilike.%${input.arama}%,barkod.eq.${input.arama}`)
        .limit(10)

      if (error) return { hata: error.message }
      if (!data?.length) return { mesaj: `"${input.arama}" ile eşleşen ürün bulunamadı.` }

      return {
        toplam_sonuc: data.length,
        urunler: (data as Array<{ ad: string; urun_kodu: string; yayinevi: string; mevcut_stok: number; ayrilmis_stok: number; serbest_stok: number; kritik_stok: number }>).map((u) => ({
          ad: u.ad,
          urun_kodu: u.urun_kodu,
          yayinevi: u.yayinevi,
          mevcut_stok: u.mevcut_stok,
          ayrilmis_stok: u.ayrilmis_stok,
          serbest_stok: u.serbest_stok,
          kritik_stok: u.kritik_stok,
          durum: u.serbest_stok <= 0 ? 'STOK YOK' : u.mevcut_stok <= u.kritik_stok ? 'KRİTİK' : 'YETERLİ',
        })),
      }
    }

    case 'match_incoming': {
      const { data: urunler } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu')
        .or(`ad.ilike.%${input.urun_adi}%,urun_kodu.ilike.%${input.urun_adi}%`)
        .limit(3)

      if (!urunler?.length) return { hata: `"${input.urun_adi}" ile eşleşen ürün bulunamadı.` }

      const urun = urunler[0]

      const { data: talepler } = await supabase
        .from('talep_kalemleri')
        .select(`
          id, istenen_adet, onaylanan_adet,
          talepler!inner (id, talep_no, talep_tarihi,
            okullar (ad, okul_kodu))
        `)
        .eq('urun_id', urun.id)
        .in('talepler.durum', ['talep_alindi', 'siparis_acildi', 'urun_bekleniyor', 'urun_geldi'])
        .order('talepler(talep_tarihi)', { ascending: true })
        .limit(20)

      if (!talepler?.length) {
        return {
          mesaj: `${urun.ad} için açık sipariş bekleyen talep yok. Ürün genel stoka girişi yapılabilir.`,
          urun: urun.ad,
          gelen_adet: input.adet,
        }
      }

      let kalanAdet = input.adet as number
      const dagitim = []

      for (const kalem of talepler) {
        if (kalanAdet <= 0) break
        const gerekli = (kalem.onaylanan_adet ?? kalem.istenen_adet ?? 0) as number
        const dagit = Math.min(kalanAdet, gerekli)
        const talep = kalem.talepler as unknown as Record<string, unknown>
        const okul = talep?.okullar as Record<string, unknown>
        dagitim.push({
          talep_kalem_id: kalem.id,
          talep_no: talep.talep_no,
          talep_tarihi: talep.talep_tarihi,
          okul: okul.ad,
          istenen_adet: gerekli,
          dagitilacak_adet: dagit,
        })
        kalanAdet -= dagit
      }

      const onay_bekle = input.onay_bekle !== false

      return {
        urun: urun.ad,
        urun_id: urun.id,
        gelen_adet: input.adet,
        dagitim,
        kalan_stok: kalanAdet,
        mesaj: onay_bekle
          ? `Dağıtım önerisi hazır. "${urun.ad}" için ${dagitim.length} okula dağıtım yapılabilir.${kalanAdet > 0 ? ` ${kalanAdet} adet genel stoka kalacak.` : ''} Onaylamak için "uygula" veya "onayla" yazın.`
          : 'Dağıtım uygulanıyor...',
        onay_bekliyor: onay_bekle,
      }
    }

    case 'get_school_status': {
      const { data: okul } = await supabase
        .from('okullar')
        .select('id, ad, okul_kodu, sehir, yetkili_ad, yetkili_tel')
        .ilike('ad', `%${input.okul_adi}%`)
        .limit(1)
        .single()

      if (!okul) return { hata: `"${input.okul_adi}" adında okul bulunamadı.` }

      const [talepler, sevkiyatlar, faturalar, tahsilatlar] = await Promise.all([
        supabase
          .from('talepler')
          .select(`talep_no, durum, talep_tarihi,
            talep_kalemleri(istenen_adet, urunler(ad))`)
          .eq('okul_id', okul.id)
          .not('durum', 'eq', 'kapandi')
          .order('created_at', { ascending: false })
          .limit(15),
        supabase
          .from('sevkiyatlar')
          .select('sevkiyat_no, sevk_tarihi, durum, takip_kodu, kargo_firmasi')
          .eq('okul_id', okul.id)
          .order('sevk_tarihi', { ascending: false })
          .limit(10),
        supabase
          .from('faturalar')
          .select('fatura_no, fatura_tarihi, genel_toplam, durum')
          .eq('okul_id', okul.id)
          .order('fatura_tarihi', { ascending: false })
          .limit(10),
        supabase
          .from('tahsilatlar')
          .select('tahsilat_tarihi, tutar, durum')
          .eq('okul_id', okul.id)
          .order('tahsilat_tarihi', { ascending: false })
          .limit(10),
      ])

      const toplam_fatura = (faturalar.data || []).reduce((s: number, f: { genel_toplam: number | null }) => s + (f.genel_toplam || 0), 0)
      const toplam_tahsilat = (tahsilatlar.data || []).reduce((s: number, t: { tutar: number }) => s + (t.tutar || 0), 0)

      return {
        okul: { ad: okul.ad, kod: okul.okul_kodu, sehir: okul.sehir, yetkili: okul.yetkili_ad, tel: okul.yetkili_tel },
        aktif_talepler: talepler.data,
        son_sevkiyatlar: sevkiyatlar.data,
        son_faturalar: faturalar.data,
        son_tahsilatlar: tahsilatlar.data,
        ozet: {
          aktif_talep_sayisi: talepler.data?.length ?? 0,
          toplam_fatura_tutari: toplam_fatura,
          toplam_tahsilat: toplam_tahsilat,
          bekleyen_tahsilat: toplam_fatura - toplam_tahsilat,
        },
      }
    }

    case 'get_unshipped': {
      const { data, error } = await supabase
        .from('talepler')
        .select(`
          talep_no, talep_tarihi, durum,
          okullar (ad, sehir),
          talep_kalemleri (
            istenen_adet,
            urunler (ad)
          )
        `)
        .eq('durum', 'okul_icin_ayrildi')
        .order('talep_tarihi', { ascending: true })

      if (error) return { hata: error.message }

      return {
        toplam: data?.length ?? 0,
        mesaj: data?.length === 0
          ? 'Kargoya verilmeyi bekleyen sipariş yok.'
          : `${data?.length} sipariş kargoya verilmeyi bekliyor.`,
        siparisler: data,
      }
    }

    case 'get_uninvoiced': {
      const { data, error } = await supabase
        .from('sevkiyatlar')
        .select('id, sevkiyat_no, sevk_tarihi, durum, okullar(ad)')
        .in('durum', ['kargoya_verildi', 'teslim_edildi'])
        .order('sevk_tarihi', { ascending: true })

      if (error) return { hata: error.message }

      const { data: faturalanmislar } = await supabase
        .from('faturalar')
        .select('sevkiyat_id')
        .not('sevkiyat_id', 'is', null)

      const faturalanmisIdler = new Set((faturalanmislar || []).map((f: { sevkiyat_id: string | null }) => f.sevkiyat_id))
      const faturalanmayanlar = (data || []).filter((s: { id: string }) => !faturalanmisIdler.has(s.id))

      return {
        toplam: faturalanmayanlar.length,
        mesaj: faturalanmayanlar.length === 0
          ? 'Faturalanmayı bekleyen sevkiyat yok.'
          : `${faturalanmayanlar.length} sevkiyatın faturası kesilmemiş.`,
        sevkiyatlar: faturalanmayanlar,
      }
    }

    case 'get_unpaid': {
      const { data, error } = await supabase
        .from('faturalar')
        .select(`
          fatura_no, fatura_tarihi, vade_tarihi, genel_toplam, durum,
          okullar (ad),
          tahsilatlar (tutar)
        `)
        .eq('durum', 'kesildi')
        .order('vade_tarihi', { ascending: true })

      if (error) return { hata: error.message }

      const bugun = new Date().toISOString().split('T')[0]
      const sonuclar = (data as unknown as Array<{ tahsilatlar?: { tutar: number }[]; genel_toplam: number | null; vade_tarihi: string | null; [key: string]: unknown }> || []).map((f) => {
        const tahsilat = (f.tahsilatlar || []).reduce((s: number, t: { tutar: number }) => s + (t.tutar || 0), 0)
        const kalan = (f.genel_toplam || 0) - tahsilat
        const vadesi_gecti = f.vade_tarihi ? f.vade_tarihi < bugun : false
        return { ...f, tahsilat_toplam: tahsilat, kalan_tutar: kalan, vadesi_gecti }
      }).filter((f: { kalan_tutar: number }) => f.kalan_tutar > 0)

      const filtrelenmis = input.vade_gecmis_mi
        ? sonuclar.filter((f: { vadesi_gecti: boolean }) => f.vadesi_gecti)
        : sonuclar

      const toplam_bekleyen = filtrelenmis.reduce((s: number, f: { kalan_tutar: number }) => s + f.kalan_tutar, 0)

      return {
        toplam: filtrelenmis.length,
        toplam_tutar: toplam_bekleyen,
        mesaj: filtrelenmis.length === 0
          ? 'Bekleyen tahsilat yok.'
          : `${filtrelenmis.length} fatura için toplam ${toplam_bekleyen.toLocaleString('tr-TR')} TL tahsilat bekliyor.`,
        faturalar: filtrelenmis,
      }
    }

    case 'get_set_contents': {
      const { data, error } = await supabase
        .from('setler')
        .select(`
          set_kodu, ad, seviye, ders,
          set_icerikleri (
            adet, sira,
            urunler (ad, urun_kodu, liste_fiyati, yayinevleri(ad))
          )
        `)
        .ilike('ad', `%${input.set_adi}%`)
        .limit(3)

      if (error) return { hata: error.message }
      if (!data?.length) return { mesaj: `"${input.set_adi}" adında set bulunamadı.` }

      return {
        setler: (data as unknown as Array<{ ad: string; set_kodu: string; seviye: string | null; set_icerikleri?: unknown[] }>).map((s) => ({
          ad: s.ad,
          set_kodu: s.set_kodu,
          seviye: s.seviye,
          icerik: s.set_icerikleri,
          toplam_urun: s.set_icerikleri?.length ?? 0,
        })),
      }
    }

    case 'get_daily_summary': {
      const bugun = new Date().toISOString().split('T')[0]

      const [talepler, stok_girisleri, sevkiyatlar] = await Promise.all([
        supabase
          .from('talepler')
          .select('id, talep_no, okullar(ad)')
          .gte('created_at', bugun)
          .lt('created_at', bugun + 'T23:59:59'),
        supabase
          .from('stok_hareketleri')
          .select('adet')
          .eq('hareket_tipi', 'giris')
          .gte('created_at', bugun),
        supabase
          .from('sevkiyatlar')
          .select('sevkiyat_no, okullar(ad)')
          .gte('created_at', bugun),
      ])

      // Bekleyen işleri ayrı sorgula
      const [bekleyenTalepSayisi, kargoBekleyen, faturaBekleyen, tahsilatBekleyen] = await Promise.all([
        supabase.from('talepler').select('id', { count: 'exact', head: true }).eq('durum', 'talep_alindi'),
        supabase.from('talepler').select('id', { count: 'exact', head: true }).eq('durum', 'okul_icin_ayrildi'),
        supabase.from('sevkiyatlar').select('id', { count: 'exact', head: true }).in('durum', ['kargoya_verildi', 'teslim_edildi']),
        supabase.from('faturalar').select('id', { count: 'exact', head: true }).eq('durum', 'kesildi'),
      ])

      return {
        tarih: bugun,
        bugun_alinan_talepler: talepler.data?.length ?? 0,
        bugun_gelen_urunler: stok_girisleri.data?.length ?? 0,
        bugun_yapilan_sevkiyatlar: sevkiyatlar.data?.length ?? 0,
        bekleyen_isler: {
          yayinevine_gecilmemis_talepler: bekleyenTalepSayisi.count ?? 0,
          kargoya_verilmeyi_bekleyen: kargoBekleyen.count ?? 0,
          faturalanmayi_bekleyen: faturaBekleyen.count ?? 0,
          tahsilat_bekleyen: tahsilatBekleyen.count ?? 0,
        },
        detaylar: {
          talepler: talepler.data,
          sevkiyatlar: sevkiyatlar.data,
        },
      }
    }

    case 'search_orders': {
      const arama = input.arama as string
      const tur = input.tur as string | undefined

      const sonuclar: Record<string, unknown[]> = {}

      if (!tur || tur === 'talep') {
        const { data } = await supabase
          .from('talepler')
          .select('talep_no, durum, talep_tarihi, okullar(ad), talep_kalemleri(istenen_adet, urunler(ad))')
          .or(`talep_no.ilike.%${arama}%`)
          .limit(10)
        if (data?.length) sonuclar.talepler = data
      }

      if (!tur || tur === 'siparis') {
        const { data } = await supabase
          .from('yayinevi_siparisleri')
          .select('siparis_no, durum, siparis_tarihi, yayinevleri(ad)')
          .ilike('siparis_no', `%${arama}%`)
          .limit(10)
        if (data?.length) sonuclar.yayinevi_siparisleri = data
      }

      if (!tur || tur === 'sevkiyat') {
        const { data } = await supabase
          .from('sevkiyatlar')
          .select('sevkiyat_no, durum, takip_kodu, okullar(ad)')
          .or(`sevkiyat_no.ilike.%${arama}%,takip_kodu.ilike.%${arama}%`)
          .limit(10)
        if (data?.length) sonuclar.sevkiyatlar = data
      }

      if (!tur || tur === 'fatura') {
        const { data } = await supabase
          .from('faturalar')
          .select('fatura_no, durum, fatura_tarihi, genel_toplam, okullar(ad)')
          .ilike('fatura_no', `%${arama}%`)
          .limit(10)
        if (data?.length) sonuclar.faturalar = data
      }

      // Okul adıyla da arayalım
      if (!tur) {
        const { data: okulTalepler } = await supabase
          .from('talepler')
          .select('talep_no, durum, talep_tarihi, okullar!inner(ad)')
          .ilike('okullar.ad', `%${arama}%`)
          .limit(10)
        if (okulTalepler?.length) {
          sonuclar.okul_talepleri = okulTalepler
        }
      }

      return {
        arama,
        toplam: Object.values(sonuclar).flat().length,
        sonuclar,
      }
    }

    case 'get_unmatched_stock': {
      // Eşleştirilmiş stok hareket ID'lerini al
      const { data: eslesmisler } = await supabase
        .from('eslesme_kayitlari')
        .select('stok_hareket_id')

      const eslesmisIdler = (eslesmisler || []).map((e) => e.stok_hareket_id)

      let query = supabase
        .from('stok_hareketleri')
        .select(`*, urunler (ad, urun_kodu, barkod)`)
        .eq('hareket_tipi', 'giris')
        .gt('adet', 0)
        .order('created_at', { ascending: false })
        .limit(20)

      if (eslesmisIdler.length > 0) {
        query = query.not('id', 'in', `(${eslesmisIdler.join(',')})`)
      }

      const { data, error } = await query
      if (error) return { hata: error.message }

      return {
        toplam: data?.length ?? 0,
        mesaj: !data?.length
          ? 'Eşleştirme bekleyen stok girişi yok.'
          : `${data.length} stok girişi henüz bir okula eşleştirilmemiş.`,
        girisler: data?.map((h) => {
          const urun = h.urunler as unknown as { ad: string; urun_kodu: string } | null
          return {
            id: h.id,
            urun: urun?.ad,
            urun_kodu: urun?.urun_kodu,
            adet: h.adet,
            tarih: h.created_at,
            notlar: h.notlar,
          }
        }),
      }
    }

    // ===== YAZMA ARAÇLARI =====

    case 'add_stock': {
      // Ürünü bul
      const { data: urunler } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu, barkod')
        .or(`ad.ilike.%${input.urun_adi}%,urun_kodu.ilike.%${input.urun_adi}%,barkod.eq.${input.urun_adi}`)
        .limit(5)

      if (!urunler?.length) return { hata: `"${input.urun_adi}" ile eşleşen ürün bulunamadı. Önce ürün kartı oluşturulmalı.` }

      if (urunler.length > 1) {
        return {
          uyari: 'Birden fazla ürün eşleşti. Lütfen daha spesifik bir isim veya kod verin.',
          eslesen_urunler: urunler.map(u => ({ ad: u.ad, kod: u.urun_kodu, barkod: u.barkod })),
        }
      }

      const urun = urunler[0]
      const adet = input.adet as number

      if (adet <= 0) return { hata: 'Adet sıfırdan büyük olmalı.' }

      // Stok girişi oluştur
      const { data: hareket, error } = await supabase
        .from('stok_hareketleri')
        .insert({
          urun_id: urun.id,
          hareket_tipi: 'giris',
          adet: adet,
          notlar: (input.notlar as string) || `Agent ile stok girişi - ${adet} adet`,
        })
        .select()
        .single()

      if (error) return { hata: `Stok girişi başarısız: ${error.message}` }

      // Güncel stoğu getir
      const { data: stok } = await supabase
        .from('v_stok_anlik')
        .select('mevcut_stok, serbest_stok')
        .eq('urun_id', urun.id)
        .single()

      return {
        basarili: true,
        mesaj: `${urun.ad} için ${adet} adet stok girişi yapıldı.`,
        urun: urun.ad,
        urun_kodu: urun.urun_kodu,
        eklenen_adet: adet,
        guncel_stok: stok?.mevcut_stok ?? adet,
        serbest_stok: stok?.serbest_stok ?? adet,
        hareket_id: hareket.id,
      }
    }

    case 'adjust_stock': {
      const { data: urunler } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu')
        .or(`ad.ilike.%${input.urun_adi}%,urun_kodu.ilike.%${input.urun_adi}%,barkod.eq.${input.urun_adi}`)
        .limit(3)

      if (!urunler?.length) return { hata: `"${input.urun_adi}" ile eşleşen ürün bulunamadı.` }

      if (urunler.length > 1) {
        return {
          uyari: 'Birden fazla ürün eşleşti.',
          eslesen_urunler: urunler.map(u => ({ ad: u.ad, kod: u.urun_kodu })),
        }
      }

      const urun = urunler[0]
      const adet = input.adet as number
      const neden = input.neden as string

      const { data: hareket, error } = await supabase
        .from('stok_hareketleri')
        .insert({
          urun_id: urun.id,
          hareket_tipi: 'duzeltme',
          adet: adet,
          notlar: `Düzeltme: ${neden}`,
        })
        .select()
        .single()

      if (error) return { hata: `Stok düzeltme başarısız: ${error.message}` }

      const { data: stok } = await supabase
        .from('v_stok_anlik')
        .select('mevcut_stok, serbest_stok')
        .eq('urun_id', urun.id)
        .single()

      return {
        basarili: true,
        mesaj: `${urun.ad} için stok düzeltmesi yapıldı. ${adet > 0 ? '+' : ''}${adet} adet. Neden: ${neden}`,
        urun: urun.ad,
        duzeltme_miktari: adet,
        guncel_stok: stok?.mevcut_stok ?? 0,
        serbest_stok: stok?.serbest_stok ?? 0,
        hareket_id: hareket.id,
      }
    }

    case 'apply_matching': {
      const dagitim = input.dagitim as Array<{ talep_kalem_id: string; adet: number }>

      if (!dagitim?.length) return { hata: 'Dağıtım listesi boş.' }

      // Ürünü bul
      const { data: urunler } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu')
        .or(`ad.ilike.%${input.urun_adi}%,urun_kodu.ilike.%${input.urun_adi}%`)
        .limit(1)

      if (!urunler?.length) return { hata: `"${input.urun_adi}" ile eşleşen ürün bulunamadı.` }
      const urun = urunler[0]

      // Önce toplam adedi stoka giriş yap
      const toplamAdet = dagitim.reduce((s, d) => s + d.adet, 0)

      const { data: girisHareket, error: girisError } = await supabase
        .from('stok_hareketleri')
        .insert({
          urun_id: urun.id,
          hareket_tipi: 'giris',
          adet: toplamAdet,
          notlar: `Agent eşleştirme girişi - ${toplamAdet} adet`,
        })
        .select()
        .single()

      if (girisError) return { hata: `Stok girişi başarısız: ${girisError.message}` }

      // Her dağıtım için okul_ayirma ve eşleştirme kaydı oluştur
      const sonuclar = []
      for (const d of dagitim) {
        // Talep kaleminden talep_id al
        const { data: kalem } = await supabase
          .from('talep_kalemleri')
          .select('talep_id, talepler(talep_no, okullar(ad))')
          .eq('id', d.talep_kalem_id)
          .single()

        if (!kalem) continue

        // Okul_ayirma stok hareketi
        await supabase
          .from('stok_hareketleri')
          .insert({
            urun_id: urun.id,
            hareket_tipi: 'okul_ayirma',
            adet: -d.adet,
            talep_kalem_id: d.talep_kalem_id,
            talep_id: kalem.talep_id,
            notlar: 'Agent eşleştirme ile ayrıldı',
          })
          .select()
          .single()

        // Eşleştirme kaydı
        await supabase.from('eslesme_kayitlari').insert({
          stok_hareket_id: girisHareket.id,
          talep_kalem_id: d.talep_kalem_id,
          eslesen_adet: d.adet,
          ai_oneri: true,
          ai_guven_skoru: 1.0,
        })

        // Talep durumunu güncelle
        await supabase
          .from('talepler')
          .update({ durum: 'okul_icin_ayrildi' })
          .eq('id', kalem.talep_id)
          .in('durum', ['talep_alindi', 'siparis_acildi', 'urun_bekleniyor', 'urun_geldi'])

        const talep = kalem.talepler as unknown as { talep_no: string; okullar: { ad: string } }
        sonuclar.push({
          talep_no: talep?.talep_no,
          okul: talep?.okullar?.ad,
          adet: d.adet,
        })
      }

      return {
        basarili: true,
        mesaj: `${urun.ad} için ${sonuclar.length} okula dağıtım tamamlandı.`,
        dagitim_sonuclari: sonuclar,
      }
    }

    case 'update_status': {
      const kayit_tipi = input.kayit_tipi as string
      const kayit_no = input.kayit_no as string
      const yeni_durum = input.yeni_durum as string

      if (kayit_tipi === 'talep') {
        const { data: talep } = await supabase
          .from('talepler')
          .select('id, talep_no, durum')
          .ilike('talep_no', `%${kayit_no}%`)
          .limit(1)
          .single()

        if (!talep) return { hata: `"${kayit_no}" numaralı talep bulunamadı.` }

        const { error } = await supabase
          .from('talepler')
          .update({ durum: yeni_durum as TalepDurumu, notlar: (input.notlar as string) || undefined })
          .eq('id', talep.id)

        if (error) return { hata: `Güncelleme başarısız: ${error.message}` }

        return {
          basarili: true,
          mesaj: `${talep.talep_no} durumu "${yeni_durum}" olarak güncellendi.`,
          eski_durum: talep.durum,
          yeni_durum,
        }
      }

      if (kayit_tipi === 'sevkiyat') {
        const { data: sevkiyat } = await supabase
          .from('sevkiyatlar')
          .select('id, sevkiyat_no, durum')
          .ilike('sevkiyat_no', `%${kayit_no}%`)
          .limit(1)
          .single()

        if (!sevkiyat) return { hata: `"${kayit_no}" numaralı sevkiyat bulunamadı.` }

        const { error } = await supabase
          .from('sevkiyatlar')
          .update({
            durum: yeni_durum as 'hazirlaniyor' | 'kargoya_verildi' | 'teslim_edildi' | 'iade',
            notlar: (input.notlar as string) || undefined,
          })
          .eq('id', sevkiyat.id)

        if (error) return { hata: `Güncelleme başarısız: ${error.message}` }

        return {
          basarili: true,
          mesaj: `${sevkiyat.sevkiyat_no} durumu "${yeni_durum}" olarak güncellendi.`,
          eski_durum: sevkiyat.durum,
          yeni_durum,
        }
      }

      return { hata: `Geçersiz kayıt tipi: ${kayit_tipi}` }
    }

    case 'create_request': {
      // Okulu bul
      const { data: okul } = await supabase
        .from('okullar')
        .select('id, ad, okul_kodu')
        .ilike('ad', `%${input.okul_adi}%`)
        .limit(1)
        .single()

      if (!okul) return { hata: `"${input.okul_adi}" adında okul bulunamadı. Lütfen tam adını yazın veya önce okul kartı oluşturun.` }

      const kalemler = input.kalemler as Array<{ urun_adi: string; adet: number }>

      // Ürünleri bul
      const bulunanKalemler = []
      const bulunamayanlar = []

      for (const k of kalemler) {
        const { data: urunler } = await supabase
          .from('urunler')
          .select('id, ad, urun_kodu, liste_fiyati')
          .or(`ad.ilike.%${k.urun_adi}%,urun_kodu.ilike.%${k.urun_adi}%`)
          .limit(1)

        if (urunler?.length) {
          bulunanKalemler.push({ urun_id: urunler[0].id, urun_ad: urunler[0].ad, adet: k.adet, fiyat: urunler[0].liste_fiyati })
        } else {
          bulunamayanlar.push(k.urun_adi)
        }
      }

      if (bulunamayanlar.length > 0 && bulunanKalemler.length === 0) {
        return { hata: `Şu ürünler bulunamadı: ${bulunamayanlar.join(', ')}. Önce ürün kartları oluşturulmalı.` }
      }

      // Talep numarası üret
      const { data: numara } = await supabase.rpc('sonraki_numara', { p_prefix: 'T' })

      const { data: talep, error: talepError } = await supabase
        .from('talepler')
        .insert({
          talep_no: numara ?? `T-${Date.now()}`,
          okul_id: okul.id,
          durum: 'talep_alindi',
          talep_tarihi: new Date().toISOString().split('T')[0],
          notlar: (input.notlar as string) || 'Agent ile oluşturuldu',
        })
        .select()
        .single()

      if (talepError) return { hata: `Talep oluşturulamadı: ${talepError.message}` }

      // Kalemleri ekle
      const { error: kalemError } = await supabase.from('talep_kalemleri').insert(
        bulunanKalemler.map((k) => ({
          talep_id: talep.id,
          urun_id: k.urun_id,
          istenen_adet: k.adet,
          birim_fiyat: k.fiyat,
          toplam_tutar: (k.fiyat || 0) * k.adet,
        }))
      )

      if (kalemError) return { hata: `Kalemler eklenemedi: ${kalemError.message}` }

      return {
        basarili: true,
        mesaj: `${okul.ad} için ${talep.talep_no} numaralı talep oluşturuldu.`,
        talep_no: talep.talep_no,
        okul: okul.ad,
        kalemler: bulunanKalemler.map(k => ({ urun: k.urun_ad, adet: k.adet })),
        bulunamayan_urunler: bulunamayanlar.length > 0 ? bulunamayanlar : undefined,
      }
    }

    case 'list_products': {
      let query = supabase
        .from('urunler')
        .select('ad, urun_kodu, barkod, seviye, liste_fiyati, yayinevleri(ad, kod)')
        .eq('aktif', true)
        .order('ad')
        .limit((input.limit as number) || 20)

      if (input.arama) {
        query = query.or(`ad.ilike.%${input.arama}%,urun_kodu.ilike.%${input.arama}%,barkod.eq.${input.arama}`)
      }
      if (input.yayinevi) {
        query = query.ilike('yayinevleri.ad', `%${input.yayinevi}%`)
      }

      const { data, error } = await query
      if (error) return { hata: error.message }

      return {
        toplam: data?.length ?? 0,
        urunler: data,
      }
    }

    case 'list_schools': {
      let query = supabase
        .from('okullar')
        .select('ad, okul_kodu, sehir, ilce, yetkili_ad, yetkili_tel')
        .eq('aktif', true)
        .order('ad')
        .limit(30)

      if (input.arama) {
        query = query.or(`ad.ilike.%${input.arama}%,sehir.ilike.%${input.arama}%,okul_kodu.ilike.%${input.arama}%`)
      }

      const { data, error } = await query
      if (error) return { hata: error.message }

      return {
        toplam: data?.length ?? 0,
        okullar: data,
      }
    }

    default:
      return { hata: `Bilinmeyen araç: ${toolName}` }
  }
}
