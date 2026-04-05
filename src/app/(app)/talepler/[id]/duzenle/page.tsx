'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { getTalep, updateTalepDurum, addTalepKalemi, removeTalepKalemi } from '@/actions/talep.actions'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Loader2, Plus, Trash2, Search } from 'lucide-react'
import Link from 'next/link'
import { TALEP_DURUM_ETIKET, formatPara } from '@/lib/utils'
import type { TalepDurumu } from '@/types/database.types'

const DURUM_LISTESI: TalepDurumu[] = [
  'talep_alindi', 'siparis_acildi', 'urun_bekleniyor', 'urun_geldi',
  'okul_icin_ayrildi', 'kargoya_verildi', 'teslim_edildi',
  'faturalanmadi', 'fatura_kesildi', 'tahsilat_bekleniyor',
  'tahsil_edildi', 'kapandi',
]

type Kalem = {
  id: string
  istenen_adet: number
  birim_fiyat: number | null
  toplam_tutar: number | null
  urunler: { id: string; ad: string; urun_kodu: string; liste_fiyati: number } | null
  setler: { ad: string; set_kodu: string } | null
}

type UrunSonuc = { id: string; ad: string; urun_kodu: string; liste_fiyati: number }

export default function TalepDuzenlePage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const supabase = createClient()

  const [yukleniyor, setYukleniyor] = useState(false)
  const [getiriliyor, setGetiriliyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [talep, setTalep] = useState<{ talep_no: string; durum: string; notlar: string | null } | null>(null)
  const [kalemler, setKalemler] = useState<Kalem[]>([])
  const [yeniDurum, setYeniDurum] = useState('')
  const [notlar, setNotlar] = useState('')

  // Ürün ekleme state
  const [urunArama, setUrunArama] = useState('')
  const [urunSonuclar, setUrunSonuclar] = useState<UrunSonuc[]>([])
  const [seciliUrun, setSeciliUrun] = useState<UrunSonuc | null>(null)
  const [ekleAdet, setEkleAdet] = useState(1)
  const [ekleBirimFiyat, setEkleBirimFiyat] = useState('')
  const [aramaYukleniyor, setAramaYukleniyor] = useState(false)
  const [eklemeYukleniyor, setEklemeYukleniyor] = useState(false)
  const aramaTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    getTalep(id).then((data) => {
      setTalep({ talep_no: data.talep_no ?? '', durum: data.durum ?? '', notlar: data.notlar ?? '' })
      setYeniDurum(data.durum ?? '')
      setNotlar(data.notlar ?? '')
      setKalemler((data.talep_kalemleri ?? []) as unknown as Kalem[])
      setGetiriliyor(false)
    }).catch(() => {
      setHata('Talep yüklenemedi')
      setGetiriliyor(false)
    })
  }, [id])

  useEffect(() => {
    if (!urunArama || urunArama.length < 2) {
      setUrunSonuclar([])
      return
    }
    if (aramaTimeout.current) clearTimeout(aramaTimeout.current)
    aramaTimeout.current = setTimeout(async () => {
      setAramaYukleniyor(true)
      const { data } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu, liste_fiyati')
        .eq('aktif', true)
        .or(`ad.ilike.%${urunArama}%,urun_kodu.ilike.%${urunArama}%`)
        .limit(8)
      setUrunSonuclar((data as UrunSonuc[]) || [])
      setAramaYukleniyor(false)
    }, 300)
  }, [urunArama])

  async function handleDurumSubmit(e: React.FormEvent) {
    e.preventDefault()
    setYukleniyor(true)
    setHata(null)
    try {
      await updateTalepDurum(id, yeniDurum as TalepDurumu, notlar || undefined)
      router.push(`/talepler/${id}`)
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Güncelleme başarısız')
      setYukleniyor(false)
    }
  }

  async function handleKalemEkle() {
    if (!seciliUrun) return
    setEklemeYukleniyor(true)
    try {
      const fiyat = ekleBirimFiyat ? parseFloat(ekleBirimFiyat) : seciliUrun.liste_fiyati
      await addTalepKalemi(id, seciliUrun.id, ekleAdet, fiyat)
      // Refresh kalemleri
      const data = await getTalep(id)
      setKalemler((data.talep_kalemleri ?? []) as unknown as Kalem[])
      setSeciliUrun(null)
      setUrunArama('')
      setUrunSonuclar([])
      setEkleAdet(1)
      setEkleBirimFiyat('')
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Kalem eklenemedi')
    }
    setEklemeYukleniyor(false)
  }

  async function handleKalemSil(kalem_id: string) {
    try {
      await removeTalepKalemi(kalem_id, id)
      setKalemler((prev) => prev.filter((k) => k.id !== kalem_id))
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Kalem silinemedi')
    }
  }

  if (getiriliyor) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/talepler/${id}`}><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Talep Düzenle</h1>
          <p className="text-sm text-gray-500">{talep?.talep_no}</p>
        </div>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700">{hata}</div>
      )}

      {/* Kalemler */}
      <Card>
        <CardHeader><CardTitle className="text-base">Ürün Kalemleri</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {/* Mevcut kalemler */}
          {kalemler.length > 0 && (
            <div className="rounded border border-gray-200 divide-y divide-gray-100">
              {kalemler.map((kalem) => {
                const ad = kalem.urunler?.ad ?? kalem.setler?.ad ?? '-'
                const kod = kalem.urunler?.urun_kodu ?? kalem.setler?.set_kodu ?? ''
                const fiyat = kalem.birim_fiyat ?? kalem.urunler?.liste_fiyati ?? 0
                const toplam = kalem.toplam_tutar ?? fiyat * kalem.istenen_adet
                return (
                  <div key={kalem.id} className="flex items-center gap-3 px-3 py-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900">{ad}</div>
                      {kod && <div className="text-xs text-gray-400">{kod}</div>}
                    </div>
                    <div className="text-sm text-gray-600 w-12 text-center">{kalem.istenen_adet} adet</div>
                    <div className="text-sm text-gray-700 w-24 text-right">{formatPara(toplam)}</div>
                    <button
                      onClick={() => handleKalemSil(kalem.id)}
                      className="text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {/* Ürün arama & ekleme */}
          <div className="border border-dashed border-gray-300 rounded-lg p-4 space-y-3 bg-gray-50">
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Ürün Ekle</div>

            {!seciliUrun ? (
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Ürün adı veya kodu ile ara..."
                  value={urunArama}
                  onChange={(e) => setUrunArama(e.target.value)}
                  className="pl-8"
                />
                {aramaYukleniyor && (
                  <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-gray-400" />
                )}
                {urunSonuclar.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-auto">
                    {urunSonuclar.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSeciliUrun(u)
                          setEkleBirimFiyat(String(u.liste_fiyati))
                          setUrunSonuclar([])
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm"
                      >
                        <div className="font-medium text-gray-900">{u.ad}</div>
                        <div className="text-xs text-gray-400">{u.urun_kodu} · {formatPara(u.liste_fiyati)}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-white border border-gray-200 rounded px-3 py-2">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{seciliUrun.ad}</div>
                    <div className="text-xs text-gray-400">{seciliUrun.urun_kodu}</div>
                  </div>
                  <button onClick={() => setSeciliUrun(null)} className="text-gray-400 hover:text-gray-600 text-xs">Değiştir</button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Adet</Label>
                    <Input
                      type="number"
                      min={1}
                      value={ekleAdet}
                      onChange={(e) => setEkleAdet(parseInt(e.target.value) || 1)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Birim Fiyat (₺)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={ekleBirimFiyat}
                      onChange={(e) => setEkleBirimFiyat(e.target.value)}
                    />
                  </div>
                </div>
                <Button size="sm" onClick={handleKalemEkle} disabled={eklemeYukleniyor}>
                  {eklemeYukleniyor ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4 mr-1" />Ekle</>}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Durum güncelleme */}
      <form onSubmit={handleDurumSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Durum Güncelle</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Mevcut Durum</Label>
              <div className="text-sm text-gray-600 bg-gray-50 rounded px-3 py-2">
                {TALEP_DURUM_ETIKET[(talep?.durum ?? 'talep_alindi') as TalepDurumu]}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Yeni Durum</Label>
              <Select value={yeniDurum} onValueChange={setYeniDurum}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DURUM_LISTESI.map((d) => (
                    <SelectItem key={d} value={d}>{TALEP_DURUM_ETIKET[d]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notlar">Notlar</Label>
              <Textarea
                id="notlar"
                value={notlar}
                onChange={(e) => setNotlar(e.target.value)}
                rows={3}
                placeholder="Güncelleme ile ilgili not..."
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" asChild><Link href={`/talepler/${id}`}>İptal</Link></Button>
          <Button type="submit" disabled={yukleniyor}>
            {yukleniyor ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Kaydediliyor...</> : 'Güncelle'}
          </Button>
        </div>
      </form>
    </div>
  )
}
