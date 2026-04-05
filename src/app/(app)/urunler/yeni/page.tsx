'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createUrun } from '@/actions/urun.actions'
import { getYayinevleri } from '@/actions/urun.actions'
import { getTedarikciler, createTedarikci } from '@/actions/tedarikci.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Loader2, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { SEVIYE_LISTESI, DERS_LISTESI } from '@/lib/utils'

interface Yayinevi { id: string; ad: string; kod: string }
interface Tedarikci { id: string; ad: string; kod: string }

export default function YeniUrunPage() {
  const router = useRouter()
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [yayinevleri, setYayinevleri] = useState<Yayinevi[]>([])
  const [tedarikciler, setTedarikciler] = useState<Tedarikci[]>([])
  const [yayineviId, setYayineviId] = useState('')
  const [tedarikciId, setTedarikciId] = useState('')
  const [seviye, setSeviye] = useState('')
  const [ders, setDers] = useState('')
  const [kdvOrani, setKdvOrani] = useState('0')

  // Yeni tedarikçi modal
  const [tedarikciModalAcik, setTedarikciModalAcik] = useState(false)
  const [yeniTedarikciAd, setYeniTedarikciAd] = useState('')
  const [tedarikciEkleniyor, setTedarikciEkleniyor] = useState(false)

  useEffect(() => {
    Promise.all([getYayinevleri(), getTedarikciler().catch(() => [])]).then(([yData, tData]) => {
      setYayinevleri(yData as Yayinevi[])
      setTedarikciler(tData as Tedarikci[])
    }).catch(() => {})
  }, [])

  async function handleTedarikciOlustur() {
    if (!yeniTedarikciAd.trim()) return
    setTedarikciEkleniyor(true)
    try {
      const fd = new FormData()
      fd.set('ad', yeniTedarikciAd.trim())
      const result = await createTedarikci(fd)
      if (result) {
        const yeni = result as unknown as Tedarikci
        setTedarikciler((prev) => [...prev, yeni])
        setTedarikciId(yeni.id)
        setTedarikciModalAcik(false)
        setYeniTedarikciAd('')
      }
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Tedarikçi oluşturulamadı')
    }
    setTedarikciEkleniyor(false)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setYukleniyor(true)
    setHata(null)
    try {
      const form = e.currentTarget
      const formData = new FormData(form)
      if (yayineviId) formData.set('yayinevi_id', yayineviId)
      if (tedarikciId) formData.set('tedarikci_id', tedarikciId)
      if (seviye) formData.set('seviye', seviye)
      if (ders) formData.set('ders', ders)
      formData.set('kdv_orani', kdvOrani)
      await createUrun(formData)
      router.push('/urunler')
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Ürün kaydedilemedi. Lütfen tekrar deneyin.')
      setYukleniyor(false)
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/urunler"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Yeni Ürün</h1>
          <p className="text-sm text-gray-500">Ürün kataloğuna yeni ürün ekle</p>
        </div>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700">{hata}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Temel Bilgiler</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ad">Ürün Adı <span className="text-red-500">*</span></Label>
              <Input id="ad" name="ad" required placeholder="Ürün adını girin" disabled={yukleniyor} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Yayınevi</Label>
                <Select value={yayineviId || '__bos__'} onValueChange={(v) => setYayineviId(v === '__bos__' ? '' : v)} disabled={yukleniyor}>
                  <SelectTrigger><SelectValue placeholder="Yayınevi seçin" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__bos__">Seçiniz</SelectItem>
                    {yayinevleri.map((y) => <SelectItem key={y.id} value={y.id}>{y.ad}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Tedarikçi</Label>
                <div className="flex gap-1.5">
                  <Select value={tedarikciId || '__bos__'} onValueChange={(v) => setTedarikciId(v === '__bos__' ? '' : v)} disabled={yukleniyor}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder="Tedarikçi (opsiyonel)" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__bos__">Seçiniz</SelectItem>
                      {tedarikciler.map((t) => <SelectItem key={t.id} value={t.id}>{t.ad}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="flex-shrink-0"
                    title="Yeni tedarikçi ekle"
                    onClick={() => setTedarikciModalAcik(true)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Inline yeni tedarikçi formu */}
            {tedarikciModalAcik && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-blue-800">Yeni Tedarikçi Ekle</span>
                  <button type="button" onClick={() => { setTedarikciModalAcik(false); setYeniTedarikciAd('') }} className="text-blue-400 hover:text-blue-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Tedarikçi adı"
                    value={yeniTedarikciAd}
                    onChange={(e) => setYeniTedarikciAd(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleTedarikciOlustur())}
                    className="flex-1 bg-white"
                  />
                  <Button type="button" size="sm" onClick={handleTedarikciOlustur} disabled={tedarikciEkleniyor || !yeniTedarikciAd.trim()}>
                    {tedarikciEkleniyor ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Ekle'}
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="barkod">Barkod</Label>
                <Input id="barkod" name="barkod" placeholder="9771234567890" disabled={yukleniyor} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="isbn">ISBN</Label>
                <Input id="isbn" name="isbn" placeholder="978-975-..." disabled={yukleniyor} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Sınıflandırma</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Seviye</Label>
                <Select value={seviye || '__bos__'} onValueChange={(v) => setSeviye(v === '__bos__' ? '' : v)} disabled={yukleniyor}>
                  <SelectTrigger><SelectValue placeholder="Seviye seçin" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__bos__">Seçiniz</SelectItem>
                    {SEVIYE_LISTESI.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Ders</Label>
                <Select value={ders || '__bos__'} onValueChange={(v) => setDers(v === '__bos__' ? '' : v)} disabled={yukleniyor}>
                  <SelectTrigger><SelectValue placeholder="Ders seçin" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__bos__">Seçiniz</SelectItem>
                    {DERS_LISTESI.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Fiyat &amp; Stok</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="liste_fiyati">Liste Fiyatı (₺)</Label>
                <Input id="liste_fiyati" name="liste_fiyati" type="number" step="0.01" min="0" placeholder="0.00" disabled={yukleniyor} />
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
                <Label htmlFor="kritik_stok">Kritik Stok Adedi</Label>
                <Input id="kritik_stok" name="kritik_stok" type="number" min="0" defaultValue={3} disabled={yukleniyor} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Açıklama</CardTitle></CardHeader>
          <CardContent>
            <Textarea id="aciklama" name="aciklama" placeholder="Ürün hakkında ek bilgi..." rows={3} disabled={yukleniyor} />
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" asChild disabled={yukleniyor}><Link href="/urunler">İptal</Link></Button>
          <Button type="submit" disabled={yukleniyor}>
            {yukleniyor ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Kaydediliyor...</> : 'Ürünü Kaydet'}
          </Button>
        </div>
      </form>
    </div>
  )
}
