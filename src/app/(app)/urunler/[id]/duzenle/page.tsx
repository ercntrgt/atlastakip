'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { getUrun, updateUrun, getYayinevleri } from '@/actions/urun.actions'
import { getTedarikciler, createTedarikci } from '@/actions/tedarikci.actions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Loader2, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { SEVIYE_LISTESI, DERS_LISTESI } from '@/lib/utils'

export default function UrunDuzenlePage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [yukleniyor, setYukleniyor] = useState(false)
  const [getiriliyor, setGetiriliyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [urun, setUrun] = useState<Record<string, string | number | boolean | null>>({})
  const [yayinevleri, setYayinevleri] = useState<Array<{ id: string; ad: string; kod: string }>>([])
  const [tedarikciler, setTedarikciler] = useState<Array<{ id: string; ad: string; kod: string }>>([])
  const [seviye, setSeviye] = useState('')
  const [ders, setDers] = useState('')
  const [yayineviId, setYayineviId] = useState('')
  const [tedarikciId, setTedarikciId] = useState('')
  const [kdvOrani, setKdvOrani] = useState('0')
  const [tedarikciModalAcik, setTedarikciModalAcik] = useState(false)
  const [yeniTedarikciAd, setYeniTedarikciAd] = useState('')
  const [tedarikciEkleniyor, setTedarikciEkleniyor] = useState(false)

  useEffect(() => {
    Promise.all([getUrun(id), getYayinevleri(), getTedarikciler()]).then(([urunData, yayineviData, tedarikciData]) => {
      setUrun(urunData as unknown as Record<string, string | number | boolean | null>)
      setYayinevleri(yayineviData)
      setTedarikciler(tedarikciData)
      setSeviye((urunData.seviye as string) || '')
      setDers((urunData.ders as string) || '')
      setYayineviId((urunData.yayinevi_id as string) || '')
      setTedarikciId((urunData.tedarikci_id as string) || '')
      setKdvOrani(String(urunData.kdv_orani ?? 0))
      setGetiriliyor(false)
    }).catch(() => {
      setHata('Ürün yüklenemedi')
      setGetiriliyor(false)
    })
  }, [id])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setYukleniyor(true)
    setHata(null)

    try {
      const formData = new FormData(e.currentTarget)
      formData.set('yayinevi_id', yayineviId)
      formData.set('tedarikci_id', tedarikciId)
      formData.set('seviye', seviye)
      formData.set('ders', ders)
      formData.set('kdv_orani', kdvOrani)
      await updateUrun(id, formData)
      router.push('/urunler')
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Güncelleme başarısız')
      setYukleniyor(false)
    }
  }

  if (getiriliyor) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/urunler"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ürün Düzenle</h1>
          <p className="text-sm text-gray-500">{urun.ad as string} ({urun.urun_kodu as string})</p>
        </div>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700">{hata}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Ürün Bilgileri</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ad">Ürün Adı <span className="text-red-500">*</span></Label>
              <Input id="ad" name="ad" required defaultValue={(urun.ad as string) || ''} disabled={yukleniyor} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Yayınevi</Label>
                <Select value={yayineviId} onValueChange={setYayineviId}>
                  <SelectTrigger><SelectValue placeholder="Yayınevi seçin" /></SelectTrigger>
                  <SelectContent>
                    {yayinevleri.map((y) => (
                      <SelectItem key={y.id} value={y.id}>{y.ad}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tedarikçi</Label>
                <div className="flex gap-1.5">
                  <Select value={tedarikciId || '__bos__'} onValueChange={(v) => setTedarikciId(v === '__bos__' ? '' : v)}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder="Tedarikçi (opsiyonel)" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__bos__">Tedarikçi yok</SelectItem>
                      {tedarikciler.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.ad}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="icon" className="flex-shrink-0" onClick={() => setTedarikciModalAcik(true)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {tedarikciModalAcik && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-2 mt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-blue-800">Yeni Tedarikçi</span>
                      <button type="button" onClick={() => { setTedarikciModalAcik(false); setYeniTedarikciAd('') }} className="text-blue-400 hover:text-blue-600"><X className="h-3.5 w-3.5" /></button>
                    </div>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Tedarikçi adı"
                        value={yeniTedarikciAd}
                        onChange={(e) => setYeniTedarikciAd(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            if (!yeniTedarikciAd.trim()) return
                            setTedarikciEkleniyor(true)
                            try {
                              const fd = new FormData()
                              fd.set('ad', yeniTedarikciAd.trim())
                              const result = await createTedarikci(fd)
                              if (result) {
                                const yeni = result as unknown as { id: string; ad: string; kod: string }
                                setTedarikciler((prev) => [...prev, yeni])
                                setTedarikciId(yeni.id)
                                setTedarikciModalAcik(false)
                                setYeniTedarikciAd('')
                              }
                            } catch { /* ignore */ }
                            setTedarikciEkleniyor(false)
                          }
                        }}
                        className="flex-1 bg-white text-xs h-8"
                      />
                      <Button type="button" size="sm" className="h-8 text-xs" disabled={tedarikciEkleniyor || !yeniTedarikciAd.trim()}
                        onClick={async () => {
                          if (!yeniTedarikciAd.trim()) return
                          setTedarikciEkleniyor(true)
                          try {
                            const fd = new FormData()
                            fd.set('ad', yeniTedarikciAd.trim())
                            const result = await createTedarikci(fd)
                            if (result) {
                              const yeni = result as unknown as { id: string; ad: string; kod: string }
                              setTedarikciler((prev) => [...prev, yeni])
                              setTedarikciId(yeni.id)
                              setTedarikciModalAcik(false)
                              setYeniTedarikciAd('')
                            }
                          } catch { /* ignore */ }
                          setTedarikciEkleniyor(false)
                        }}
                      >
                        {tedarikciEkleniyor ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Ekle'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="barkod">Barkod</Label>
                <Input id="barkod" name="barkod" defaultValue={(urun.barkod as string) || ''} disabled={yukleniyor} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="isbn">ISBN</Label>
                <Input id="isbn" name="isbn" defaultValue={(urun.isbn as string) || ''} disabled={yukleniyor} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Seviye</Label>
                <Select value={seviye} onValueChange={setSeviye}>
                  <SelectTrigger><SelectValue placeholder="Seviye seçin" /></SelectTrigger>
                  <SelectContent>
                    {SEVIYE_LISTESI.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Ders</Label>
                <Select value={ders} onValueChange={setDers}>
                  <SelectTrigger><SelectValue placeholder="Ders seçin" /></SelectTrigger>
                  <SelectContent>
                    {DERS_LISTESI.map((d) => (
                      <SelectItem key={d} value={d}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="liste_fiyati">Liste Fiyatı (TL)</Label>
                <Input id="liste_fiyati" name="liste_fiyati" type="number" step="0.01" defaultValue={(urun.liste_fiyati as number) || 0} disabled={yukleniyor} />
              </div>
              <div className="space-y-1.5">
                <Label>Varsayılan KDV</Label>
                <Select value={kdvOrani} onValueChange={setKdvOrani} disabled={yukleniyor}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">%0</SelectItem>
                    <SelectItem value="1">%1</SelectItem>
                    <SelectItem value="10">%10</SelectItem>
                    <SelectItem value="20">%20</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kritik_stok">Kritik Stok</Label>
                <Input id="kritik_stok" name="kritik_stok" type="number" min={0} defaultValue={(urun.kritik_stok as number) || 3} disabled={yukleniyor} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="aciklama">Açıklama</Label>
              <Textarea id="aciklama" name="aciklama" rows={2} defaultValue={(urun.aciklama as string) || ''} disabled={yukleniyor} />
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" asChild><Link href="/urunler">İptal</Link></Button>
          <Button type="submit" disabled={yukleniyor}>
            {yukleniyor ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Kaydediliyor...</> : 'Kaydet'}
          </Button>
        </div>
      </form>
    </div>
  )
}
