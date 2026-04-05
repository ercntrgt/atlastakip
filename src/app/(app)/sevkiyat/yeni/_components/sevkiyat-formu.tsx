'use client'

import { useState, useTransition, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSevkiyat, createDirektSevkiyat } from '@/actions/sevkiyat.actions'
import { getTalepler } from '@/actions/talep.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { KARGO_FIRMA_LISTESI } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'

type Talep = Awaited<ReturnType<typeof getTalepler>>[number]
type Okul = { id: string; ad: string; sehir: string | null }

interface Props {
  hazirTalepler: Talep[]
  okullar: Okul[]
  onCikanTalepId?: string
  onCikanOkulId?: string
  baslangicMod?: 'talep' | 'direkt'
}

type UrunItem = { id: string; ad: string; urun_kodu: string; adet: number }

export function SevkiyatFormu({ hazirTalepler, okullar, onCikanTalepId, onCikanOkulId, baslangicMod }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState('')
  const [mod, setMod] = useState<'talep' | 'direkt'>(baslangicMod ?? (hazirTalepler.length > 0 ? 'talep' : 'direkt'))

  // Talep modu state
  const talepOkullar = Array.from(
    new Map(
      hazirTalepler.map((t) => {
        const okul = t.okullar as unknown as { id: string; ad: string } | null
        return [okul?.id ?? '', { id: okul?.id ?? '', ad: okul?.ad ?? '-' }]
      })
    ).values()
  )

  const [seciliOkulId, setSeciliOkulId] = useState<string>(() => {
    if (onCikanOkulId) return onCikanOkulId
    if (onCikanTalepId) {
      const talep = hazirTalepler.find((t) => t.id === onCikanTalepId)
      return (talep?.okullar as unknown as { id: string } | null)?.id ?? ''
    }
    return talepOkullar[0]?.id ?? ''
  })
  const [seciliKalemler, setSeciliKalemler] = useState<Set<string>>(new Set())

  // Direkt mod state
  const [direktOkulId, setDirektOkulId] = useState(onCikanOkulId ?? '')
  const [urunArama, setUrunArama] = useState('')
  const [aramaUrunler, setAramaUrunler] = useState<{ id: string; ad: string; urun_kodu: string }[]>([])
  const [seciliUrunler, setSeciliUrunler] = useState<UrunItem[]>([])

  // Ortak state
  const [kargoFirmasi, setKargoFirmasi] = useState('')
  const [takipKodu, setTakipKodu] = useState('')
  const [kargoUcreti, setKargoUcreti] = useState('')
  const [notlar, setNotlar] = useState('')

  // Talep modu kalemler
  const okulTalepler = hazirTalepler.filter(
    (t) => (t.okullar as unknown as { id: string } | null)?.id === seciliOkulId
  )

  type Kalem = { id: string; talep_id: string; talep_no: string; urun_adi: string; istenen_adet: number }

  const tumKalemler: Kalem[] = okulTalepler.flatMap((talep) =>
    ((talep.talep_kalemleri as unknown as { id: string; istenen_adet: number; urunler: { ad: string } | null; setler: { ad: string } | null }[]) ?? []).map((k) => ({
      id: k.id,
      talep_id: talep.id,
      talep_no: talep.talep_no,
      urun_adi: k.urunler?.ad ?? k.setler?.ad ?? 'Bilinmeyen',
      istenen_adet: k.istenen_adet,
    }))
  )

  useState(() => {
    if (onCikanTalepId) {
      const kalemIds = tumKalemler
        .filter((k) => k.talep_id === onCikanTalepId)
        .map((k) => k.id)
      setSeciliKalemler(new Set(kalemIds))
    }
  })

  // Ürün arama (direkt mod)
  useEffect(() => {
    if (mod !== 'direkt' || urunArama.length < 2) {
      setAramaUrunler([])
      return
    }
    const timeout = setTimeout(async () => {
      const supabase = createClient()
      const { data } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu')
        .eq('aktif', true)
        .or(`ad.ilike.%${urunArama}%,urun_kodu.ilike.%${urunArama}%,barkod.ilike.%${urunArama}%`)
        .limit(10)
      setAramaUrunler(data ?? [])
    }, 300)
    return () => clearTimeout(timeout)
  }, [urunArama, mod])

  const toggleKalem = (kalemId: string) => {
    setSeciliKalemler((prev) => {
      const yeni = new Set(prev)
      if (yeni.has(kalemId)) yeni.delete(kalemId)
      else yeni.add(kalemId)
      return yeni
    })
  }

  const tumunuSec = () => {
    if (seciliKalemler.size === tumKalemler.length) {
      setSeciliKalemler(new Set())
    } else {
      setSeciliKalemler(new Set(tumKalemler.map((k) => k.id)))
    }
  }

  const urunEkle = (urun: { id: string; ad: string; urun_kodu: string }) => {
    if (seciliUrunler.some((u) => u.id === urun.id)) return
    setSeciliUrunler((prev) => [...prev, { ...urun, adet: 1 }])
    setUrunArama('')
    setAramaUrunler([])
  }

  const urunCikar = (urunId: string) => {
    setSeciliUrunler((prev) => prev.filter((u) => u.id !== urunId))
  }

  const urunAdetGuncelle = (urunId: string, adet: number) => {
    setSeciliUrunler((prev) => prev.map((u) => u.id === urunId ? { ...u, adet } : u))
  }

  const handleSubmit = () => {
    setHata('')

    if (mod === 'talep') {
      if (!seciliOkulId) { setHata('Okul seçin'); return }
      if (seciliKalemler.size === 0) { setHata('En az bir kalem seçin'); return }

      const kalemler = tumKalemler
        .filter((k) => seciliKalemler.has(k.id))
        .map((k) => ({ talep_kalem_id: k.id, sevk_adet: k.istenen_adet }))

      startTransition(async () => {
        try {
          const sevkiyat = await createSevkiyat({
            okul_id: seciliOkulId,
            kargo_firmasi: kargoFirmasi || undefined,
            takip_kodu: takipKodu || undefined,
            kargo_ucreti: kargoUcreti ? parseFloat(kargoUcreti) : undefined,
            notlar: notlar || undefined,
            kalemler,
          })
          router.push(`/sevkiyat/${sevkiyat.id}`)
        } catch {
          setHata('Sevkiyat oluşturulurken hata oluştu')
        }
      })
    } else {
      if (!direktOkulId) { setHata('Okul seçin'); return }
      if (seciliUrunler.length === 0) { setHata('En az bir ürün ekleyin'); return }
      if (seciliUrunler.some((u) => u.adet <= 0)) { setHata('Tüm adetler 0\'dan büyük olmalı'); return }

      startTransition(async () => {
        try {
          const sevkiyat = await createDirektSevkiyat({
            okul_id: direktOkulId,
            kargo_firmasi: kargoFirmasi || undefined,
            takip_kodu: takipKodu || undefined,
            kargo_ucreti: kargoUcreti ? parseFloat(kargoUcreti) : undefined,
            notlar: notlar || undefined,
            urunler: seciliUrunler.map((u) => ({ urun_id: u.id, adet: u.adet })),
          })
          router.push(`/sevkiyat/${sevkiyat.id}`)
        } catch {
          setHata('Sevkiyat oluşturulurken hata oluştu')
        }
      })
    }
  }

  return (
    <div className="space-y-6">
      {/* Mod Seçimi */}
      <div className="flex gap-2">
        <button
          onClick={() => setMod('talep')}
          className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            mod === 'talep' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          Talep Bazlı
        </button>
        <button
          onClick={() => setMod('direkt')}
          className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            mod === 'direkt' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          Direkt Sevkiyat
        </button>
      </div>

      {mod === 'talep' ? (
        <>
          {/* Talep Modu - Okul Seçimi */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">Okul Seçimi</h2>
            {talepOkullar.length === 0 ? (
              <p className="text-sm text-gray-400">Kargoya hazır talep bulunmuyor. Direkt sevkiyat modunu kullanabilirsiniz.</p>
            ) : (
              <div className="space-y-1">
                <Label>Okul</Label>
                <Select value={seciliOkulId} onValueChange={(v) => { setSeciliOkulId(v); setSeciliKalemler(new Set()) }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Okul seçin..." />
                  </SelectTrigger>
                  <SelectContent>
                    {talepOkullar.map((o) => (
                      <SelectItem key={o.id} value={o.id}>{o.ad}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Talep Modu - Kalem Seçimi */}
          {seciliOkulId && tumKalemler.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-gray-900">Kalemler</h2>
                <button onClick={tumunuSec} className="text-xs text-blue-600 hover:underline">
                  {seciliKalemler.size === tumKalemler.length ? 'Seçimi Kaldır' : 'Tümünü Seç'}
                </button>
              </div>
              <div className="space-y-2">
                {tumKalemler.map((kalem) => (
                  <label
                    key={kalem.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      seciliKalemler.has(kalem.id)
                        ? 'border-blue-300 bg-blue-50'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={seciliKalemler.has(kalem.id)}
                      onChange={() => toggleKalem(kalem.id)}
                      className="rounded"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900">{kalem.urun_adi}</div>
                      <div className="text-xs text-gray-500">{kalem.talep_no} · {kalem.istenen_adet} adet</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Direkt Mod - Okul Seçimi */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">Okul Seçimi</h2>
            <div className="space-y-1">
              <Label>Okul</Label>
              <Select value={direktOkulId} onValueChange={setDirektOkulId}>
                <SelectTrigger>
                  <SelectValue placeholder="Okul seçin..." />
                </SelectTrigger>
                <SelectContent>
                  {okullar.map((o) => (
                    <SelectItem key={o.id} value={o.id}>{o.ad}{o.sehir ? ` (${o.sehir})` : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Direkt Mod - Ürün Ekleme */}
          <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">Ürün Ekle</h2>
            <div className="relative">
              <Input
                value={urunArama}
                onChange={(e) => setUrunArama(e.target.value)}
                placeholder="Ürün adı, kodu veya barkod ile arayın..."
              />
              {aramaUrunler.length > 0 && (
                <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {aramaUrunler.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => urunEkle(u)}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 border-b border-gray-100 last:border-0"
                    >
                      <span className="font-medium">{u.ad}</span>
                      <span className="text-gray-400 ml-2">{u.urun_kodu}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {seciliUrunler.length > 0 && (
              <div className="space-y-2 mt-3">
                {seciliUrunler.map((urun) => (
                  <div key={urun.id} className="flex items-center gap-3 p-3 rounded-lg border border-gray-200">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900">{urun.ad}</div>
                      <div className="text-xs text-gray-400">{urun.urun_kodu}</div>
                    </div>
                    <Input
                      type="number"
                      min="1"
                      value={urun.adet}
                      onChange={(e) => urunAdetGuncelle(urun.id, parseInt(e.target.value) || 1)}
                      className="w-20"
                    />
                    <button onClick={() => urunCikar(urun.id)} className="text-red-500 hover:text-red-700 text-sm">
                      Kaldır
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Kargo Bilgileri */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-5 space-y-4">
        <h2 className="font-semibold text-gray-900">Kargo Bilgileri</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label>Kargo Firması</Label>
            <Select value={kargoFirmasi} onValueChange={setKargoFirmasi}>
              <SelectTrigger>
                <SelectValue placeholder="Firma seçin..." />
              </SelectTrigger>
              <SelectContent>
                {KARGO_FIRMA_LISTESI.map((f) => (
                  <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="takip">Takip Kodu</Label>
            <Input id="takip" value={takipKodu} onChange={(e) => setTakipKodu(e.target.value)} placeholder="Kargo takip numarası" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ucret">Kargo Ücreti (₺)</Label>
            <Input id="ucret" type="number" min="0" step="0.01" value={kargoUcreti} onChange={(e) => setKargoUcreti(e.target.value)} placeholder="0.00" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="notlar">Notlar</Label>
            <Input id="notlar" value={notlar} onChange={(e) => setNotlar(e.target.value)} placeholder="Opsiyonel" />
          </div>
        </div>
      </div>

      {hata && <p className="text-sm text-red-600">{hata}</p>}

      <Button onClick={handleSubmit} disabled={isPending} className="w-full">
        {isPending ? 'Oluşturuluyor...' : 'Sevkiyat Oluştur'}
      </Button>
    </div>
  )
}
