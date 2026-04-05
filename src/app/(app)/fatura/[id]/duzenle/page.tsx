'use client'

import { useState, useEffect, useRef, useTransition } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { getFatura, updateFatura, type FaturaKalem } from '@/actions/fatura.actions'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Plus, Trash2, Search, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { formatPara } from '@/lib/utils'
import type { FaturaDurumu } from '@/types/database.types'

type UrunSonuc = { id: string; ad: string; urun_kodu: string; liste_fiyati: number; kdv_orani: number }

type Satir = FaturaKalem & {
  _key: number
  _ad: string
}

let keyCounter = 0
function yeniSatir(urun?: UrunSonuc): Satir {
  return {
    _key: ++keyCounter,
    _ad: urun?.ad ?? '',
    urun_id: urun?.id,
    aciklama: urun ? undefined : '',
    adet: 1,
    birim_fiyat: urun?.liste_fiyati ?? 0,
    iskonto_oran: undefined,
    iskonto_tutar: undefined,
    kdv_oran: 0,
  }
}

function satirToplam(s: Satir): number {
  const brut = s.adet * s.birim_fiyat
  const iskontoTL = s.iskonto_tutar ? s.iskonto_tutar * s.adet : 0
  const iskontoYuzde = s.iskonto_oran ? brut * (s.iskonto_oran / 100) : 0
  const net = brut - iskontoTL - iskontoYuzde
  return net * (1 + (s.kdv_oran ?? 0) / 100)
}

export default function FaturaDuzenlePage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const [isPending, startTransition] = useTransition()
  const supabase = createClient()

  const [getiriliyor, setGetiriliyor] = useState(true)
  const [hata, setHata] = useState('')
  const [okulAd, setOkulAd] = useState('')

  // Header fields
  const [faturaNo, setFaturaNo] = useState('')
  const [faturaTarihi, setFaturaTarihi] = useState('')
  const [vadeTarihi, setVadeTarihi] = useState('')
  const [durum, setDurum] = useState<FaturaDurumu>('kesildi')
  const [muhasebeRef, setMuhasebeRef] = useState('')
  const [notlar, setNotlar] = useState('')

  // Satırlar
  const [satirlar, setSatirlar] = useState<Satir[]>([])
  const [manuelMod, setManuelMod] = useState(false)  // kalem yoksa manuel mod

  // Ürün arama
  const [aramaSatirKey, setAramaSatirKey] = useState<number | null>(null)
  const [urunArama, setUrunArama] = useState('')
  const [urunSonuclar, setUrunSonuclar] = useState<UrunSonuc[]>([])
  const [aramaYukleniyor, setAramaYukleniyor] = useState(false)
  const aramaTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    getFatura(id).then((fatura) => {
      const okul = fatura.okullar as unknown as { ad: string } | null
      setOkulAd(okul?.ad ?? '')
      setFaturaNo(fatura.fatura_no)
      setFaturaTarihi(fatura.fatura_tarihi)
      setVadeTarihi(fatura.vade_tarihi ?? '')
      setDurum(fatura.durum as FaturaDurumu)
      setMuhasebeRef(fatura.muhasebe_ref ?? '')
      setNotlar(fatura.notlar ?? '')

      // Mevcut kalemleri yükle
      type MevcutKalem = {
        id: string
        urun_id: string | null
        aciklama: string | null
        adet: number
        birim_fiyat: number
        iskonto_oran: number | null
        iskonto_tutar: number | null
        kdv_oran: number
        satir_toplam: number
        urunler: { id: string; ad: string; urun_kodu: string; liste_fiyati: number } | null
      }
      const kalemler = (fatura.fatura_kalemleri as unknown as MevcutKalem[]) ?? []

      if (kalemler.length > 0) {
        setSatirlar(kalemler.map((k) => ({
          _key: ++keyCounter,
          _ad: k.urunler?.ad ?? k.aciklama ?? '',
          urun_id: k.urun_id ?? undefined,
          aciklama: k.aciklama ?? undefined,
          adet: k.adet,
          birim_fiyat: k.birim_fiyat,
          iskonto_oran: k.iskonto_oran ?? undefined,
          iskonto_tutar: k.iskonto_tutar ?? undefined,
          kdv_oran: k.kdv_oran,
        })))
      } else {
        setManuelMod(true)
        setSatirlar([yeniSatir()])
      }

      setGetiriliyor(false)
    }).catch(() => {
      setHata('Fatura yüklenemedi')
      setGetiriliyor(false)
    })
  }, [id])

  useEffect(() => {
    if (!urunArama || urunArama.length < 2) { setUrunSonuclar([]); return }
    if (aramaTimeout.current) clearTimeout(aramaTimeout.current)
    aramaTimeout.current = setTimeout(async () => {
      setAramaYukleniyor(true)
      const { data } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu, liste_fiyati, kdv_orani')
        .eq('aktif', true)
        .or(`ad.ilike.%${urunArama}%,urun_kodu.ilike.%${urunArama}%`)
        .limit(8)
      setUrunSonuclar((data as UrunSonuc[]) || [])
      setAramaYukleniyor(false)
    }, 300)
  }, [urunArama])

  const satirToplami = satirlar.reduce((sum, s) => sum + satirToplam(s), 0)

  function satirGuncelle(key: number, update: Partial<Satir>) {
    setSatirlar((prev) => prev.map((s) => s._key === key ? { ...s, ...update } : s))
  }

  function urunSec(urun: UrunSonuc) {
    if (aramaSatirKey !== null) {
      satirGuncelle(aramaSatirKey, {
        _ad: urun.ad,
        urun_id: urun.id,
        aciklama: undefined,
        birim_fiyat: urun.liste_fiyati,
        kdv_oran: urun.kdv_orani,
      })
    }
    setAramaSatirKey(null)
    setUrunArama('')
    setUrunSonuclar([])
  }

  const handleSubmit = () => {
    if (!faturaNo.trim()) { setHata('Fatura no girin'); return }
    setHata('')
    startTransition(async () => {
      try {
        await updateFatura(id, {
          fatura_no: faturaNo.trim(),
          fatura_tarihi: faturaTarihi,
          vade_tarihi: vadeTarihi || undefined,
          durum,
          muhasebe_ref: muhasebeRef || undefined,
          notlar: notlar || undefined,
          kalemler: manuelMod ? undefined : satirlar.map(({ _key, _ad, ...rest }) => rest),
        })
        router.push('/fatura')
      } catch {
        setHata('Güncelleme sırasında hata oluştu')
      }
    })
  }

  if (getiriliyor) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
  }

  const brutToplam = satirlar.reduce((sum, s) => sum + s.adet * s.birim_fiyat, 0)
  const iskontoToplam = satirlar.reduce((sum, s) => {
    const brut = s.adet * s.birim_fiyat
    return sum + (s.iskonto_tutar ? s.iskonto_tutar * s.adet : 0) + (s.iskonto_oran ? brut * (s.iskonto_oran / 100) : 0)
  }, 0)
  const kdvToplam = satirToplami - (brutToplam - iskontoToplam)

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/fatura"><ArrowLeft className="h-4 w-4 mr-1" /> Faturalar</Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Fatura Düzenle</h1>
        <p className="text-sm text-gray-500 mt-1">{okulAd} · {faturaNo}</p>
      </div>

      {hata && <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700">{hata}</div>}

      <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-6 space-y-6">
        {/* Header bilgileri */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label>Fatura No *</Label>
            <Input value={faturaNo} onChange={(e) => setFaturaNo(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Durum</Label>
            <Select value={durum} onValueChange={(v) => setDurum(v as FaturaDurumu)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="bekliyor">Bekliyor</SelectItem>
                <SelectItem value="kesildi">Kesildi</SelectItem>
                <SelectItem value="iptal">İptal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Fatura Tarihi *</Label>
            <Input type="date" value={faturaTarihi} onChange={(e) => setFaturaTarihi(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Vade Tarihi</Label>
            <Input type="date" value={vadeTarihi} onChange={(e) => setVadeTarihi(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Muhasebe Ref</Label>
            <Input value={muhasebeRef} onChange={(e) => setMuhasebeRef(e.target.value)} placeholder="Opsiyonel" />
          </div>
          <div className="space-y-1">
            <Label>Notlar</Label>
            <Input value={notlar} onChange={(e) => setNotlar(e.target.value)} placeholder="Opsiyonel" />
          </div>
        </div>

        {/* Satır modu toggle */}
        <div className="flex gap-2 pt-2 border-t border-gray-100">
          <button onClick={() => setManuelMod(false)}
            className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
              !manuelMod ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
            }`}>
            Satır Bazlı (Ürün + İskonto)
          </button>
          <button onClick={() => setManuelMod(true)}
            className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
              manuelMod ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
            }`}>
            Sadece Header Güncelle
          </button>
        </div>

        {!manuelMod && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Fatura Satırları</div>

            {/* Başlık */}
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto] gap-2 text-xs font-medium text-gray-500 px-1">
              <span>Ürün / Açıklama</span>
              <span>Adet</span>
              <span>Birim Fiyat</span>
              <span>İsk. %</span>
              <span>İsk. ₺</span>
              <span>KDV %</span>
              <span className="w-20 text-right">Toplam</span>
            </div>

            {satirlar.map((satir) => (
              <div key={satir._key} className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto] gap-2 items-start">
                {/* Ürün */}
                <div className="relative">
                  {satir._ad ? (
                    <div className="flex items-center gap-1 bg-blue-50 border border-blue-200 rounded px-2 py-1.5">
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-blue-900 truncate">{satir._ad}</div>
                      </div>
                      <button type="button"
                        onClick={() => { satirGuncelle(satir._key, { _ad: '', urun_id: undefined }); setAramaSatirKey(satir._key); setUrunArama('') }}
                        className="text-blue-400 hover:text-blue-600 text-xs flex-shrink-0">×</button>
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-gray-400" />
                        <Input
                          placeholder="Ürün ara veya yazın..."
                          className="pl-7 text-xs h-8"
                          value={aramaSatirKey === satir._key ? urunArama : (satir.aciklama ?? '')}
                          onFocus={() => { setAramaSatirKey(satir._key); setUrunArama('') }}
                          onChange={(e) => {
                            if (aramaSatirKey === satir._key) setUrunArama(e.target.value)
                            else satirGuncelle(satir._key, { aciklama: e.target.value })
                          }}
                        />
                        {aramaYukleniyor && aramaSatirKey === satir._key && (
                          <Loader2 className="absolute right-2 top-2 h-3.5 w-3.5 animate-spin text-gray-400" />
                        )}
                      </div>
                      {aramaSatirKey === satir._key && urunSonuclar.length > 0 && (
                        <div className="absolute z-20 left-0 right-0 mt-0.5 bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-auto">
                          {urunSonuclar.map((u) => (
                            <button key={u.id} type="button" onMouseDown={() => urunSec(u)}
                              className="w-full text-left px-3 py-2 hover:bg-gray-50 text-xs">
                              <span className="font-medium">{u.ad}</span>
                              <span className="text-gray-400 ml-2">{u.urun_kodu} · {formatPara(u.liste_fiyati)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <Input type="number" min={1} value={satir.adet}
                  onChange={(e) => satirGuncelle(satir._key, { adet: parseFloat(e.target.value) || 1 })}
                  className="text-xs h-8" />
                <Input type="number" min={0} step="0.01" value={satir.birim_fiyat}
                  onChange={(e) => satirGuncelle(satir._key, { birim_fiyat: parseFloat(e.target.value) || 0 })}
                  className="text-xs h-8" />
                <Input type="number" min={0} max={100} step="0.1" placeholder="0"
                  value={satir.iskonto_oran ?? ''}
                  onChange={(e) => satirGuncelle(satir._key, { iskonto_oran: e.target.value ? parseFloat(e.target.value) : undefined })}
                  className="text-xs h-8" />
                <Input type="number" min={0} step="0.01" placeholder="0"
                  value={satir.iskonto_tutar ?? ''}
                  onChange={(e) => satirGuncelle(satir._key, { iskonto_tutar: e.target.value ? parseFloat(e.target.value) : undefined })}
                  className="text-xs h-8" />
                <Select value={String(satir.kdv_oran ?? 0)}
                  onValueChange={(v) => satirGuncelle(satir._key, { kdv_oran: parseFloat(v) })}>
                  <SelectTrigger className="text-xs h-8"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">%0</SelectItem>
                    <SelectItem value="1">%1</SelectItem>
                    <SelectItem value="10">%10</SelectItem>
                    <SelectItem value="20">%20</SelectItem>
                  </SelectContent>
                </Select>

                <div className="flex items-center gap-1 justify-end">
                  <span className="text-xs font-medium text-gray-700 w-20 text-right">
                    {formatPara(satirToplam(satir))}
                  </span>
                  <button type="button" onClick={() => setSatirlar((prev) => prev.filter((s) => s._key !== satir._key))}
                    className="text-gray-300 hover:text-red-500 transition-colors ml-1">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            <Button type="button" variant="outline" size="sm"
              onClick={() => setSatirlar((prev) => [...prev, yeniSatir()])}
              className="text-xs">
              <Plus className="h-3.5 w-3.5 mr-1" /> Satır Ekle
            </Button>

            {/* Özet */}
            {satirlar.length > 0 && (
              <div className="rounded-lg bg-gray-50 border border-gray-100 p-4 space-y-1 text-sm ml-auto max-w-xs">
                <div className="flex justify-between text-gray-600">
                  <span>Ara Toplam</span><span>{formatPara(brutToplam)}</span>
                </div>
                {iskontoToplam > 0 && (
                  <div className="flex justify-between text-red-600">
                    <span>İskonto</span><span>-{formatPara(iskontoToplam)}</span>
                  </div>
                )}
                {kdvToplam > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>KDV</span><span>{formatPara(kdvToplam)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-gray-200">
                  <span>Genel Toplam</span><span>{formatPara(satirToplami)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {manuelMod && (
          <p className="text-sm text-gray-500 bg-gray-50 rounded p-3">
            Sadece fatura bilgileri (no, tarih, durum, notlar) güncellenecek. Mevcut kalemler değişmeyecek.
          </p>
        )}

        <Button onClick={handleSubmit} disabled={isPending} className="w-full">
          {isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Kaydediliyor...</> : 'Faturayı Güncelle'}
        </Button>
      </div>
    </div>
  )
}
