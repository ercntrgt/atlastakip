'use client'

import { useState, useTransition, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createFatura, type FaturaKalem } from '@/actions/fatura.actions'
import { getFaturasizSevkiyatlar } from '@/actions/sevkiyat.actions'
import { getOkullar } from '@/actions/okul.actions'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Plus, Trash2, Search, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { formatPara } from '@/lib/utils'

type Sevkiyat = Awaited<ReturnType<typeof getFaturasizSevkiyatlar>>[number]
type Okul = { id: string; ad: string; sehir: string | null }
type UrunSonuc = { id: string; ad: string; urun_kodu: string; liste_fiyati: number; kdv_orani: number }

type Satir = FaturaKalem & {
  _key: number
  _ad: string   // display only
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
    kdv_oran: urun?.kdv_orani ?? 0,
  }
}

function satirToplam(s: Satir): number {
  const brut = s.adet * s.birim_fiyat
  const iskontoTL = s.iskonto_tutar ? s.iskonto_tutar * s.adet : 0
  const iskontoYuzde = s.iskonto_oran ? brut * (s.iskonto_oran / 100) : 0
  const net = brut - iskontoTL - iskontoYuzde
  return net * (1 + (s.kdv_oran ?? 0) / 100)
}

export default function YeniFaturaPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState('')
  const supabase = createClient()

  const [mod, setMod] = useState<'sevkiyat' | 'direkt'>(searchParams.get('okul_id') ? 'direkt' : 'sevkiyat')
  const [sevkiyatlar, setSevkiyatlar] = useState<Sevkiyat[]>([])
  const [okullar, setOkullar] = useState<Okul[]>([])
  const [seciliSevkiyatId, setSeciliSevkiyatId] = useState(searchParams.get('sevkiyat_id') ?? '')
  const [seciliOkulId, setSeciliOkulId] = useState(searchParams.get('okul_id') ?? '')
  const [faturaNo, setFaturaNo] = useState('')
  const [faturaTarihi, setFaturaTarihi] = useState(new Date().toISOString().split('T')[0])
  const [vadeTarihi, setVadeTarihi] = useState('')
  const [kdvOrani, setKdvOrani] = useState('0')
  const [muhasebeRef, setMuhasebeRef] = useState('')
  const [notlar, setNotlar] = useState('')

  // Satır bazlı mod vs manuel tutar
  const [girisModuSatir, setGirisModuSatir] = useState(true)
  const [manuelTutar, setManuelTutar] = useState('')
  const [satirlar, setSatirlar] = useState<Satir[]>([yeniSatir()])

  // Ürün arama
  const [aramaSatirKey, setAramaSatirKey] = useState<number | null>(null)
  const [urunArama, setUrunArama] = useState('')
  const [urunSonuclar, setUrunSonuclar] = useState<UrunSonuc[]>([])
  const [aramaYukleniyor, setAramaYukleniyor] = useState(false)
  const aramaTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    getFaturasizSevkiyatlar().then(setSevkiyatlar).catch(() => [])
    getOkullar().then(setOkullar).catch(() => [])
  }, [])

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

  const seciliSevkiyat = sevkiyatlar.find((s) => s.id === seciliSevkiyatId)
  const sevkiyatOkul = seciliSevkiyat?.okullar as unknown as { ad: string } | null

  const satirToplami = satirlar.reduce((sum, s) => sum + satirToplam(s), 0)
  const manuelKdvTutar = manuelTutar ? parseFloat(manuelTutar) * (parseFloat(kdvOrani) / 100) : 0
  const manuelGenel = manuelTutar ? parseFloat(manuelTutar) + manuelKdvTutar : 0

  function satirGuncelle(key: number, update: Partial<Satir>) {
    setSatirlar((prev) => prev.map((s) => s._key === key ? { ...s, ...update } : s))
  }

  function satirSil(key: number) {
    setSatirlar((prev) => prev.filter((s) => s._key !== key))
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
    let okul_id = ''
    if (mod === 'sevkiyat') {
      if (!seciliSevkiyatId) { setHata('Sevkiyat seçin'); return }
      okul_id = (seciliSevkiyat as unknown as { okul_id: string })?.okul_id ?? ''
    } else {
      if (!seciliOkulId) { setHata('Okul seçin'); return }
      okul_id = seciliOkulId
    }

    if (girisModuSatir) {
      if (satirlar.length === 0) { setHata('En az bir satır ekleyin'); return }
      if (satirlar.some((s) => !s._ad && !s.aciklama)) { setHata('Tüm satırlara ürün veya açıklama girin'); return }
    } else {
      if (!manuelTutar || parseFloat(manuelTutar) <= 0) { setHata('Geçerli bir tutar girin'); return }
    }

    startTransition(async () => {
      try {
        await createFatura({
          okul_id,
          sevkiyat_id: mod === 'sevkiyat' ? seciliSevkiyatId : undefined,
          fatura_no: faturaNo.trim(),
          fatura_tarihi: faturaTarihi,
          vade_tarihi: vadeTarihi || undefined,
          toplam_tutar: girisModuSatir ? satirToplami : parseFloat(manuelTutar),
          kdv_orani: girisModuSatir ? 0 : parseFloat(kdvOrani),
          muhasebe_ref: muhasebeRef || undefined,
          notlar: notlar || undefined,
          kalemler: girisModuSatir ? satirlar.map(({ _key, _ad, ...rest }) => rest) : undefined,
        })
        router.push('/fatura')
      } catch {
        setHata('Fatura oluşturulurken hata oluştu')
      }
    })
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/fatura"><ArrowLeft className="h-4 w-4 mr-1" /> Faturalar</Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Yeni Fatura</h1>
        <p className="text-sm text-gray-500 mt-1">Sevkiyata bağlı veya direkt okula fatura oluşturun</p>
      </div>

      {/* Mod: Sevkiyat / Direkt */}
      <div className="flex gap-2">
        {(['sevkiyat', 'direkt'] as const).map((m) => (
          <button key={m} onClick={() => setMod(m)}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
              mod === m ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}>
            {m === 'sevkiyat' ? 'Sevkiyat Bazlı' : 'Direkt Fatura'}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-6 space-y-6">
        {/* Sevkiyat / Okul seçimi */}
        {mod === 'sevkiyat' ? (
          <div className="space-y-1">
            <Label>Sevkiyat</Label>
            <Select value={seciliSevkiyatId} onValueChange={setSeciliSevkiyatId}>
              <SelectTrigger><SelectValue placeholder="Sevkiyat seçin..." /></SelectTrigger>
              <SelectContent>
                {sevkiyatlar.map((s) => {
                  const o = s.okullar as unknown as { ad: string } | null
                  return <SelectItem key={s.id} value={s.id}>{s.sevkiyat_no} — {o?.ad ?? '-'}</SelectItem>
                })}
              </SelectContent>
            </Select>
            {sevkiyatOkul && <p className="text-xs text-gray-500 mt-1">Okul: {sevkiyatOkul.ad}</p>}
          </div>
        ) : (
          <div className="space-y-1">
            <Label>Okul</Label>
            <Select value={seciliOkulId} onValueChange={setSeciliOkulId}>
              <SelectTrigger><SelectValue placeholder="Okul seçin..." /></SelectTrigger>
              <SelectContent>
                {okullar.map((o) => (
                  <SelectItem key={o.id} value={o.id}>{o.ad}{o.sehir ? ` (${o.sehir})` : ''}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Fatura başlık bilgileri */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label>Fatura No *</Label>
            <Input value={faturaNo} onChange={(e) => setFaturaNo(e.target.value)} placeholder="FAT-2024-001" />
          </div>
          <div className="space-y-1">
            <Label>Muhasebe Ref</Label>
            <Input value={muhasebeRef} onChange={(e) => setMuhasebeRef(e.target.value)} placeholder="Opsiyonel" />
          </div>
          <div className="space-y-1">
            <Label>Fatura Tarihi *</Label>
            <Input type="date" value={faturaTarihi} onChange={(e) => setFaturaTarihi(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Vade Tarihi</Label>
            <Input type="date" value={vadeTarihi} onChange={(e) => setVadeTarihi(e.target.value)} />
          </div>
        </div>

        {/* Notlar */}
        <div className="space-y-1">
          <Label>Notlar</Label>
          <Input value={notlar} onChange={(e) => setNotlar(e.target.value)} placeholder="Opsiyonel" />
        </div>

        {/* Giriş modu toggle */}
        <div className="flex gap-2 pt-2 border-t border-gray-100">
          <button onClick={() => setGirisModuSatir(true)}
            className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
              girisModuSatir ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
            }`}>
            Satır Bazlı (Ürün + İskonto)
          </button>
          <button onClick={() => setGirisModuSatir(false)}
            className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
              !girisModuSatir ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
            }`}>
            Manuel Tutar
          </button>
        </div>

        {girisModuSatir ? (
          /* ── Satır Bazlı Giriş ── */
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
              <span className="w-16 text-right">Toplam</span>
            </div>

            {satirlar.map((satir) => (
              <div key={satir._key} className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto] gap-2 items-start">
                {/* Ürün arama alanı */}
                <div className="relative">
                  {satir._ad ? (
                    <div className="flex items-center gap-1 bg-blue-50 border border-blue-200 rounded px-2 py-1.5">
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-blue-900 truncate">{satir._ad}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { satirGuncelle(satir._key, { _ad: '', urun_id: undefined }); setAramaSatirKey(satir._key); setUrunArama('') }}
                        className="text-blue-400 hover:text-blue-600 text-xs flex-shrink-0"
                      >×</button>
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
                            if (aramaSatirKey === satir._key) {
                              setUrunArama(e.target.value)
                            } else {
                              satirGuncelle(satir._key, { aciklama: e.target.value })
                            }
                          }}
                        />
                        {aramaYukleniyor && aramaSatirKey === satir._key && (
                          <Loader2 className="absolute right-2 top-2 h-3.5 w-3.5 animate-spin text-gray-400" />
                        )}
                      </div>
                      {aramaSatirKey === satir._key && urunSonuclar.length > 0 && (
                        <div className="absolute z-20 left-0 right-0 mt-0.5 bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-auto">
                          {urunSonuclar.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onMouseDown={() => urunSec(u)}
                              className="w-full text-left px-3 py-2 hover:bg-gray-50 text-xs"
                            >
                              <span className="font-medium">{u.ad}</span>
                              <span className="text-gray-400 ml-2">{u.urun_kodu} · {formatPara(u.liste_fiyati)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <Input
                  type="number" min={1} step={1}
                  value={satir.adet}
                  onChange={(e) => satirGuncelle(satir._key, { adet: parseFloat(e.target.value) || 1 })}
                  className="text-xs h-8"
                />
                <Input
                  type="number" min={0} step="0.01"
                  value={satir.birim_fiyat}
                  onChange={(e) => satirGuncelle(satir._key, { birim_fiyat: parseFloat(e.target.value) || 0 })}
                  className="text-xs h-8"
                />
                <Input
                  type="number" min={0} max={100} step="0.1"
                  placeholder="0"
                  value={satir.iskonto_oran ?? ''}
                  onChange={(e) => satirGuncelle(satir._key, { iskonto_oran: e.target.value ? parseFloat(e.target.value) : undefined })}
                  className="text-xs h-8"
                />
                <Input
                  type="number" min={0} step="0.01"
                  placeholder="0"
                  value={satir.iskonto_tutar ?? ''}
                  onChange={(e) => satirGuncelle(satir._key, { iskonto_tutar: e.target.value ? parseFloat(e.target.value) : undefined })}
                  className="text-xs h-8"
                />
                <Select
                  value={String(satir.kdv_oran ?? 0)}
                  onValueChange={(v) => satirGuncelle(satir._key, { kdv_oran: parseFloat(v) })}
                >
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
                  <button
                    type="button"
                    onClick={() => satirSil(satir._key)}
                    className="text-gray-300 hover:text-red-500 transition-colors ml-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSatirlar((prev) => [...prev, yeniSatir()])}
              className="text-xs"
            >
              <Plus className="h-3.5 w-3.5 mr-1" /> Satır Ekle
            </Button>

            {/* Özet */}
            {satirlar.length > 0 && (
              <div className="rounded-lg bg-gray-50 border border-gray-100 p-4 space-y-1 text-sm ml-auto max-w-xs">
                {satirlar.map((s) => {
                  const brut = s.adet * s.birim_fiyat
                  const iskontoTL = s.iskonto_tutar ? s.iskonto_tutar * s.adet : 0
                  const iskontoYuzde = s.iskonto_oran ? brut * (s.iskonto_oran / 100) : 0
                  const net = brut - iskontoTL - iskontoYuzde
                  return null // sadece toplam göster
                })}
                {(() => {
                  const brutToplam = satirlar.reduce((sum, s) => sum + s.adet * s.birim_fiyat, 0)
                  const iskontoToplam = satirlar.reduce((sum, s) => {
                    const brut = s.adet * s.birim_fiyat
                    return sum + (s.iskonto_tutar ? s.iskonto_tutar * s.adet : 0) + (s.iskonto_oran ? brut * (s.iskonto_oran / 100) : 0)
                  }, 0)
                  const kdvToplam = satirToplami - (brutToplam - iskontoToplam)
                  return (
                    <>
                      <div className="flex justify-between text-gray-600">
                        <span>Ara Toplam</span>
                        <span>{formatPara(brutToplam)}</span>
                      </div>
                      {iskontoToplam > 0 && (
                        <div className="flex justify-between text-red-600">
                          <span>İskonto</span>
                          <span>-{formatPara(iskontoToplam)}</span>
                        </div>
                      )}
                      {kdvToplam > 0 && (
                        <div className="flex justify-between text-gray-600">
                          <span>KDV</span>
                          <span>{formatPara(kdvToplam)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-gray-200">
                        <span>Genel Toplam</span>
                        <span>{formatPara(satirToplami)}</span>
                      </div>
                    </>
                  )
                })()}
              </div>
            )}
          </div>
        ) : (
          /* ── Manuel Tutar ── */
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Tutar (₺) *</Label>
                <Input type="number" min="0" step="0.01" value={manuelTutar} onChange={(e) => setManuelTutar(e.target.value)} placeholder="0.00" />
              </div>
              <div className="space-y-1">
                <Label>KDV Oranı (%)</Label>
                <Select value={kdvOrani} onValueChange={setKdvOrani}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">%0</SelectItem>
                    <SelectItem value="1">%1</SelectItem>
                    <SelectItem value="10">%10</SelectItem>
                    <SelectItem value="20">%20</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {manuelTutar && (
              <div className="rounded-lg bg-gray-50 p-4 space-y-1 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Ara Toplam</span><span>{formatPara(parseFloat(manuelTutar))}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>KDV ({kdvOrani}%)</span><span>{formatPara(manuelKdvTutar)}</span>
                </div>
                <div className="flex justify-between font-bold text-gray-900 pt-1 border-t border-gray-200">
                  <span>Genel Toplam</span><span>{formatPara(manuelGenel)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {hata && <p className="text-sm text-red-600">{hata}</p>}

        <Button onClick={handleSubmit} disabled={isPending} className="w-full">
          {isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Oluşturuluyor...</> : 'Fatura Oluştur'}
        </Button>
      </div>
    </div>
  )
}
