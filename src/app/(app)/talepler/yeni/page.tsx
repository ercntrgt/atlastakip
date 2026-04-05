'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { getOkullar } from '@/actions/okul.actions'
import { getUrunler } from '@/actions/urun.actions'
import { createTalep } from '@/actions/talep.actions'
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
import { Plus, Trash2, ChevronRight, ChevronLeft } from 'lucide-react'
import { formatPara } from '@/lib/utils'

type Okul = { id: string; ad: string; okul_kodu: string; sehir: string | null }
type Urun = {
  id: string
  ad: string
  urun_kodu: string
  liste_fiyati: number
  yayinevleri: { ad: string } | null
}
type Kalem = {
  urun_id: string
  urun_adi: string
  liste_fiyati: number
  istenen_adet: number
  birim_fiyat: number
  iskonto_oran: number
}

export default function YeniTalepPage() {
  const router = useRouter()
  const [adim, setAdim] = useState(1)
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState<string | null>(null)

  // Adım 1
  const [okullar, setOkullar] = useState<Okul[]>([])
  const [secilenOkulId, setSecilenOkulId] = useState('')
  const [okulArama, setOkulArama] = useState('')

  // Adım 2
  const [urunler, setUrunler] = useState<Urun[]>([])
  const [urunArama, setUrunArama] = useState('')
  const [kalemler, setKalemler] = useState<Kalem[]>([])

  // Adım 3
  const [istenedTarih, setIstenedTarih] = useState('')
  const [aciklama, setAciklama] = useState('')
  const [notlar, setNotlar] = useState('')

  useEffect(() => {
    getOkullar().then((data) => setOkullar(data as unknown as Okul[])).catch(() => {})
    getUrunler().then((data) => setUrunler(data as unknown as Urun[])).catch(() => {})
  }, [])

  const filtreliOkullar = okullar.filter((o) =>
    o.ad.toLowerCase().includes(okulArama.toLowerCase()) ||
    o.okul_kodu.toLowerCase().includes(okulArama.toLowerCase())
  )

  const secilenOkul = okullar.find((o) => o.id === secilenOkulId)

  const filtreliUrunler = urunler.filter(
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
        liste_fiyati: urun.liste_fiyati,
        istenen_adet: 1,
        birim_fiyat: urun.liste_fiyati,
        iskonto_oran: 0,
      },
    ])
    setUrunArama('')
  }

  function kalemGuncelle(urun_id: string, alan: keyof Kalem, deger: number) {
    setKalemler((prev) =>
      prev.map((k) => {
        if (k.urun_id !== urun_id) return k
        const guncellendi = { ...k, [alan]: deger }
        if (alan === 'iskonto_oran') {
          guncellendi.birim_fiyat = +(k.liste_fiyati * (1 - deger / 100)).toFixed(2)
        }
        return guncellendi
      })
    )
  }

  function kalemSil(urun_id: string) {
    setKalemler((prev) => prev.filter((k) => k.urun_id !== urun_id))
  }

  const toplamTutar = kalemler.reduce(
    (acc, k) => acc + k.birim_fiyat * k.istenen_adet,
    0
  )

  function handleSubmit() {
    if (!secilenOkulId) return setHata('Okul seçiniz.')
    if (kalemler.length === 0) return setHata('En az bir ürün ekleyiniz.')

    setHata(null)
    startTransition(async () => {
      try {
        await createTalep(
          secilenOkulId,
          kalemler.map((k) => ({
            urun_id: k.urun_id,
            istenen_adet: k.istenen_adet,
            birim_fiyat: k.birim_fiyat,
            iskonto_oran: k.iskonto_oran,
            toplam_tutar: +(k.birim_fiyat * k.istenen_adet).toFixed(2),
          })),
          {
            istenen_tarih: istenedTarih || undefined,
            aciklama: aciklama || undefined,
            notlar: notlar || undefined,
          }
        )
        router.push('/talepler')
      } catch (err) {
        setHata(err instanceof Error ? err.message : 'Talep oluşturulurken hata oluştu.')
      }
    })
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Yeni Talep Al</h1>
        <p className="text-sm text-gray-500 mt-1">Adım {adim} / 3</p>
      </div>

      {/* Adım Göstergesi */}
      <div className="flex items-center gap-2">
        {[1, 2, 3].map((a) => (
          <div key={a} className="flex items-center gap-2">
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                a === adim
                  ? 'bg-blue-600 text-white'
                  : a < adim
                  ? 'bg-green-500 text-white'
                  : 'bg-gray-100 text-gray-500'
              }`}
            >
              {a}
            </div>
            <span className={`text-sm ${a === adim ? 'font-medium text-gray-900' : 'text-gray-500'}`}>
              {a === 1 ? 'Okul' : a === 2 ? 'Ürünler' : 'Bilgiler'}
            </span>
            {a < 3 && <ChevronRight className="h-4 w-4 text-gray-300" />}
          </div>
        ))}
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          {hata}
        </div>
      )}

      {/* Adım 1: Okul Seç */}
      {adim === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Okul Seçin</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Okul Ara</Label>
              <Input
                placeholder="Okul adı veya kodu..."
                value={okulArama}
                onChange={(e) => setOkulArama(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="max-h-72 overflow-y-auto rounded-md border border-gray-200 divide-y divide-gray-100">
              {filtreliOkullar.length === 0 ? (
                <div className="p-4 text-sm text-gray-400 text-center">Okul bulunamadı</div>
              ) : (
                filtreliOkullar.map((okul) => (
                  <button
                    key={okul.id}
                    type="button"
                    onClick={() => setSecilenOkulId(okul.id)}
                    className={`w-full text-left px-4 py-3 text-sm hover:bg-blue-50 transition-colors ${
                      secilenOkulId === okul.id ? 'bg-blue-50 font-medium text-blue-700' : 'text-gray-700'
                    }`}
                  >
                    <div className="font-medium">{okul.ad}</div>
                    <div className="text-xs text-gray-400">
                      {okul.okul_kodu}
                      {okul.sehir ? ` · ${okul.sehir}` : ''}
                    </div>
                  </button>
                ))
              )}
            </div>
            {secilenOkul && (
              <div className="rounded-md bg-blue-50 border border-blue-200 px-4 py-2 text-sm text-blue-800">
                Seçilen: <strong>{secilenOkul.ad}</strong>
              </div>
            )}
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  if (!secilenOkulId) return setHata('Lütfen bir okul seçiniz.')
                  setHata(null)
                  setAdim(2)
                }}
              >
                İleri <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Adım 2: Ürün Kalemleri */}
      {adim === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Ürün Kalemleri</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Ürün Arama */}
            <div>
              <Label>Ürün Ekle</Label>
              <Input
                placeholder="Ürün adı veya kodu ara..."
                value={urunArama}
                onChange={(e) => setUrunArama(e.target.value)}
                className="mt-1"
              />
              {urunArama && (
                <div className="mt-1 max-h-48 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-sm divide-y divide-gray-100 z-10 relative">
                  {filtreliUrunler.slice(0, 20).map((urun) => (
                    <button
                      key={urun.id}
                      type="button"
                      onClick={() => urunEkle(urun)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 transition-colors"
                    >
                      <span className="font-medium">{urun.ad}</span>
                      <span className="text-xs text-gray-400 ml-2">{urun.urun_kodu}</span>
                      <span className="float-right text-gray-600">{formatPara(urun.liste_fiyati)}</span>
                    </button>
                  ))}
                  {filtreliUrunler.length === 0 && (
                    <div className="p-3 text-sm text-gray-400 text-center">Ürün bulunamadı</div>
                  )}
                </div>
              )}
            </div>

            {/* Kalem Tablosu */}
            {kalemler.length > 0 && (
              <div className="rounded-md border border-gray-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="text-left px-3 py-2 font-medium text-gray-600">Ürün</th>
                      <th className="text-left px-3 py-2 font-medium text-gray-600 w-20">Adet</th>
                      <th className="text-left px-3 py-2 font-medium text-gray-600 w-24">İskonto %</th>
                      <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">Birim Fiyat</th>
                      <th className="text-left px-3 py-2 font-medium text-gray-600 w-28">Toplam</th>
                      <th className="w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {kalemler.map((kalem) => (
                      <tr key={kalem.urun_id} className="border-b border-gray-100 last:border-0">
                        <td className="px-3 py-2">
                          <div className="font-medium text-gray-900">{kalem.urun_adi}</div>
                          <div className="text-xs text-gray-400">
                            Liste: {formatPara(kalem.liste_fiyati)}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            min={1}
                            value={kalem.istenen_adet}
                            onChange={(e) =>
                              kalemGuncelle(kalem.urun_id, 'istenen_adet', parseInt(e.target.value) || 1)
                            }
                            className="w-16 h-7 text-center"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            value={kalem.iskonto_oran}
                            onChange={(e) =>
                              kalemGuncelle(kalem.urun_id, 'iskonto_oran', parseFloat(e.target.value) || 0)
                            }
                            className="w-20 h-7 text-center"
                          />
                        </td>
                        <td className="px-3 py-2 text-gray-700">{formatPara(kalem.birim_fiyat)}</td>
                        <td className="px-3 py-2 font-medium text-gray-900">
                          {formatPara(kalem.birim_fiyat * kalem.istenen_adet)}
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
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-gray-200">
                      <td colSpan={4} className="px-3 py-2 text-sm font-medium text-right text-gray-700">
                        Toplam:
                      </td>
                      <td className="px-3 py-2 font-semibold text-gray-900">
                        {formatPara(toplamTutar)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {kalemler.length === 0 && (
              <div className="rounded-md border-2 border-dashed border-gray-200 p-8 text-center text-gray-400 text-sm">
                <Plus className="h-6 w-6 mx-auto mb-2 opacity-40" />
                Yukarıdan ürün arayın ve ekleyin
              </div>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setAdim(1)}>
                <ChevronLeft className="h-4 w-4 mr-1" /> Geri
              </Button>
              <Button
                onClick={() => {
                  if (kalemler.length === 0) return setHata('En az bir ürün ekleyiniz.')
                  setHata(null)
                  setAdim(3)
                }}
              >
                İleri <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Adım 3: Meta Bilgileri */}
      {adim === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Talep Bilgileri</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="istened_tarih">İstenen Teslim Tarihi (isteğe bağlı)</Label>
              <Input
                id="istened_tarih"
                type="date"
                value={istenedTarih}
                onChange={(e) => setIstenedTarih(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="aciklama">Açıklama (isteğe bağlı)</Label>
              <Textarea
                id="aciklama"
                placeholder="Talep açıklaması..."
                value={aciklama}
                onChange={(e) => setAciklama(e.target.value)}
                className="mt-1"
                rows={3}
              />
            </div>
            <div>
              <Label htmlFor="notlar">Notlar (isteğe bağlı)</Label>
              <Textarea
                id="notlar"
                placeholder="İç notlar..."
                value={notlar}
                onChange={(e) => setNotlar(e.target.value)}
                className="mt-1"
                rows={2}
              />
            </div>

            {/* Özet */}
            <div className="rounded-md bg-gray-50 border border-gray-200 p-4 text-sm space-y-1">
              <div className="flex justify-between text-gray-700">
                <span>Okul:</span>
                <span className="font-medium">{secilenOkul?.ad}</span>
              </div>
              <div className="flex justify-between text-gray-700">
                <span>Kalem sayısı:</span>
                <span className="font-medium">{kalemler.length}</span>
              </div>
              <div className="flex justify-between text-gray-700">
                <span>Toplam tutar:</span>
                <span className="font-semibold">{formatPara(toplamTutar)}</span>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setAdim(2)}>
                <ChevronLeft className="h-4 w-4 mr-1" /> Geri
              </Button>
              <Button onClick={handleSubmit} disabled={isPending}>
                {isPending ? 'Kaydediliyor...' : 'Talebi Kaydet'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
