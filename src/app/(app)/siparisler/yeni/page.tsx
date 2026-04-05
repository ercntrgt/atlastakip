'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { getYayinevleri, getUrunler } from '@/actions/urun.actions'
import { createYayineviSiparis } from '@/actions/siparis.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus, Trash2, Truck } from 'lucide-react'
import { formatPara } from '@/lib/utils'

type Tedarikci = { id: string; ad: string }
type Yayinevi = { id: string; ad: string; kod: string; yetkili_ad: string | null; tedarikciler: Tedarikci | null }
type Urun = {
  id: string
  ad: string
  urun_kodu: string
  liste_fiyati: number
  yayinevleri: { ad: string; kod: string } | null
}
type Kalem = {
  urun_id: string
  urun_adi: string
  urun_kodu: string
  istenen_adet: number
  alis_fiyati: number
}

const SIPARIS_KANALI = [
  { value: 'email', label: 'E-Posta' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'telefon', label: 'Telefon' },
]

export default function YeniSiparisPage() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState<string | null>(null)

  const [yayinevleri, setYayinevleri] = useState<Yayinevi[]>([])
  const [tumUrunler, setTumUrunler] = useState<Urun[]>([])

  const [secilenYayineviId, setSecilenYayineviId] = useState('')
  const [urunArama, setUrunArama] = useState('')
  const [kalemler, setKalemler] = useState<Kalem[]>([])
  const [kanal, setKanal] = useState('email')
  const [tahminiGelis, setTahminiGelis] = useState('')
  const [notlar, setNotlar] = useState('')

  useEffect(() => {
    getYayinevleri().then((data) => setYayinevleri(data as unknown as Yayinevi[])).catch(() => {})
  }, [])

  useEffect(() => {
    if (secilenYayineviId) {
      getUrunler(secilenYayineviId)
        .then((data) => setTumUrunler(data as unknown as Urun[]))
        .catch(() => {})
    } else {
      setTumUrunler([])
    }
    setKalemler([])
    setUrunArama('')
  }, [secilenYayineviId])

  const secilenYayinevi = yayinevleri.find((y) => y.id === secilenYayineviId)
  const yayineviTedarikci = secilenYayinevi?.tedarikciler ?? null

  const filtreliUrunler = tumUrunler.filter(
    (u) =>
      u.ad.toLowerCase().includes(urunArama.toLowerCase()) ||
      u.urun_kodu.toLowerCase().includes(urunArama.toLowerCase())
  )

  function urunEkle(urun: Urun) {
    if (kalemler.find((k) => k.urun_id === urun.id)) return
    setKalemler((prev) => [
      ...prev,
      {
        urun_id: urun.id,
        urun_adi: urun.ad,
        urun_kodu: urun.urun_kodu,
        istenen_adet: 1,
        alis_fiyati: 0,
      },
    ])
    setUrunArama('')
  }

  function kalemGuncelle(urun_id: string, alan: 'istenen_adet' | 'alis_fiyati', deger: number) {
    setKalemler((prev) =>
      prev.map((k) => (k.urun_id === urun_id ? { ...k, [alan]: deger } : k))
    )
  }

  function kalemSil(urun_id: string) {
    setKalemler((prev) => prev.filter((k) => k.urun_id !== urun_id))
  }

  function handleSubmit() {
    if (!secilenYayineviId) return setHata('Lütfen bir yayınevi seçiniz.')
    if (kalemler.length === 0) return setHata('En az bir ürün ekleyiniz.')

    setHata(null)
    startTransition(async () => {
      try {
        await createYayineviSiparis({
          yayinevi_id: secilenYayineviId,
          siparis_kanali: kanal,
          tahmini_gelis: tahminiGelis || undefined,
          notlar: notlar || undefined,
          kalemler: kalemler.map((k) => ({
            urun_id: k.urun_id,
            istenen_adet: k.istenen_adet,
            alis_fiyati: k.alis_fiyati || undefined,
          })),
        })
        router.push('/siparisler')
      } catch (err) {
        setHata(err instanceof Error ? err.message : 'Sipariş oluşturulurken hata oluştu.')
      }
    })
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Yeni Yayınevi Siparişi</h1>
        <p className="text-sm text-gray-500 mt-1">Yayınevine ürün siparişi oluşturun</p>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          {hata}
        </div>
      )}

      {/* Sipariş Bilgileri */}
      <Card>
        <CardHeader>
          <CardTitle>Sipariş Bilgileri</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">

          {/* Yayınevi */}
          <div>
            <Label htmlFor="yayinevi">Yayınevi</Label>
            <Select value={secilenYayineviId} onValueChange={setSecilenYayineviId}>
              <SelectTrigger id="yayinevi" className="mt-1">
                <SelectValue placeholder="Yayınevi seçin..." />
              </SelectTrigger>
              <SelectContent>
                {yayinevleri.map((y) => (
                  <SelectItem key={y.id} value={y.id}>
                    {y.ad}
                    {y.yetkili_ad ? ` · ${y.yetkili_ad}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Seçili yayınevinin tedarikçisi */}
            {secilenYayinevi && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                <Truck className="h-3.5 w-3.5 text-gray-400" />
                {yayineviTedarikci
                  ? <span>Tedarikçi: <span className="font-medium text-gray-700">{yayineviTedarikci.ad}</span></span>
                  : <span className="italic text-gray-400">Tedarikçi atanmamış</span>
                }
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="kanal">Sipariş Kanalı</Label>
            <Select value={kanal} onValueChange={setKanal}>
              <SelectTrigger id="kanal" className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SIPARIS_KANALI.map((k) => (
                  <SelectItem key={k.value} value={k.value}>
                    {k.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="tahmini_gelis">Tahmini Geliş Tarihi (isteğe bağlı)</Label>
            <Input
              id="tahmini_gelis"
              type="date"
              value={tahminiGelis}
              onChange={(e) => setTahminiGelis(e.target.value)}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="notlar">Notlar (isteğe bağlı)</Label>
            <Textarea
              id="notlar"
              placeholder="Sipariş notları..."
              value={notlar}
              onChange={(e) => setNotlar(e.target.value)}
              className="mt-1"
              rows={2}
            />
          </div>
        </CardContent>
      </Card>

      {/* Ürün Kalemleri */}
      <Card>
        <CardHeader>
          <CardTitle>Ürün Kalemleri</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!secilenYayineviId ? (
            <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-sm text-amber-700">
              Ürün eklemek için önce yayınevi seçiniz.
            </div>
          ) : (
            <>
              <div>
                <Label>Ürün Ara</Label>
                <Input
                  placeholder={`${secilenYayinevi?.ad ?? ''} ürünlerinde ara...`}
                  value={urunArama}
                  onChange={(e) => setUrunArama(e.target.value)}
                  className="mt-1"
                />
                {urunArama && (
                  <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-sm divide-y divide-gray-100 relative z-10">
                    {filtreliUrunler.slice(0, 20).map((urun) => (
                      <button
                        key={urun.id}
                        type="button"
                        onClick={() => urunEkle(urun)}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 transition-colors"
                      >
                        <span className="font-medium">{urun.ad}</span>
                        <span className="text-xs text-gray-400 ml-2">{urun.urun_kodu}</span>
                      </button>
                    ))}
                    {filtreliUrunler.length === 0 && (
                      <div className="p-3 text-sm text-gray-400 text-center">Ürün bulunamadı</div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {kalemler.length > 0 && (
            <div className="rounded-md border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left px-3 py-2 font-medium text-gray-600">Ürün</th>
                    <th className="text-left px-3 py-2 font-medium text-gray-600 w-24">İstenen Adet</th>
                    <th className="text-left px-3 py-2 font-medium text-gray-600 w-32">Alış Fiyatı (₺)</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {kalemler.map((kalem) => (
                    <tr key={kalem.urun_id} className="border-b border-gray-100 last:border-0">
                      <td className="px-3 py-2">
                        <div className="font-medium text-gray-900">{kalem.urun_adi}</div>
                        <div className="text-xs text-gray-400">{kalem.urun_kodu}</div>
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          min={1}
                          value={kalem.istenen_adet}
                          onChange={(e) =>
                            kalemGuncelle(kalem.urun_id, 'istenen_adet', parseInt(e.target.value) || 1)
                          }
                          className="w-20 h-7 text-center"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          placeholder="0.00"
                          value={kalem.alis_fiyati || ''}
                          onChange={(e) =>
                            kalemGuncelle(kalem.urun_id, 'alis_fiyati', parseFloat(e.target.value) || 0)
                          }
                          className="w-28 h-7"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => kalemSil(kalem.urun_id)}
                          className="text-red-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {kalemler.some((k) => k.alis_fiyati > 0) && (
                  <tfoot>
                    <tr className="border-t border-gray-200 bg-gray-50">
                      <td colSpan={2} className="px-3 py-2 text-xs font-semibold text-right text-gray-600">
                        Toplam Tutar
                      </td>
                      <td colSpan={2} className="px-3 py-2 text-sm font-bold text-gray-900">
                        {formatPara(kalemler.reduce((s, k) => s + k.alis_fiyati * k.istenen_adet, 0))}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}

          {secilenYayineviId && kalemler.length === 0 && (
            <div className="rounded-md border-2 border-dashed border-gray-200 p-8 text-center text-gray-400 text-sm">
              <Plus className="h-6 w-6 mx-auto mb-2 opacity-40" />
              Yukarıdan ürün arayın ve ekleyin
            </div>
          )}
        </CardContent>
      </Card>

      {/* Aksiyon Butonları */}
      <div className="flex justify-between">
        <Button variant="outline" onClick={() => router.push('/siparisler')}>
          İptal
        </Button>
        <Button onClick={handleSubmit} disabled={isPending}>
          {isPending ? 'Kaydediliyor...' : 'Siparişi Oluştur'}
        </Button>
      </div>
    </div>
  )
}
