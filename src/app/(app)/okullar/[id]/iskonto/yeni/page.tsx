'use client'

import { useState, useEffect, useTransition } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { addIskontoKurali } from '@/actions/okul.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

type Yayinevi = { id: string; ad: string; kod: string }
type Urun = { id: string; ad: string; urun_kodu: string }

export default function IskontoYeniPage() {
  const router = useRouter()
  const params = useParams()
  const okul_id = params.id as string
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState('')

  const [kapsam, setKapsam] = useState<'yayinevi' | 'urun' | 'genel'>('yayinevi')
  const [yayinevleri, setYayinevleri] = useState<Yayinevi[]>([])
  const [seciliYayineviId, setSeciliYayineviId] = useState('')
  const [urunArama, setUrunArama] = useState('')
  const [aramaUrunler, setAramaUrunler] = useState<Urun[]>([])
  const [seciliUrun, setSeciliUrun] = useState<Urun | null>(null)
  const [iskontoTipi, setIskontoTipi] = useState<'oran' | 'sabit'>('oran')
  const [iskontoOran, setIskontoOran] = useState('')
  const [sabitFiyat, setSabitFiyat] = useState('')
  const [notlar, setNotlar] = useState('')

  useEffect(() => {
    const supabase = createClient()
    supabase.from('yayinevleri').select('id, ad, kod').eq('aktif', true).order('ad')
      .then(({ data }) => setYayinevleri(data ?? []))
  }, [])

  useEffect(() => {
    if (kapsam !== 'urun' || urunArama.length < 2) {
      setAramaUrunler([])
      return
    }
    const timeout = setTimeout(async () => {
      const supabase = createClient()
      const { data } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu')
        .eq('aktif', true)
        .or(`ad.ilike.%${urunArama}%,urun_kodu.ilike.%${urunArama}%`)
        .limit(10)
      setAramaUrunler(data ?? [])
    }, 300)
    return () => clearTimeout(timeout)
  }, [urunArama, kapsam])

  const handleSubmit = () => {
    if (iskontoTipi === 'oran' && (!iskontoOran || parseFloat(iskontoOran) <= 0)) {
      setHata('İskonto oranı girin')
      return
    }
    if (iskontoTipi === 'sabit' && (!sabitFiyat || parseFloat(sabitFiyat) <= 0)) {
      setHata('Sabit fiyat girin')
      return
    }
    if (kapsam === 'yayinevi' && !seciliYayineviId) {
      setHata('Yayınevi seçin')
      return
    }
    if (kapsam === 'urun' && !seciliUrun) {
      setHata('Ürün seçin')
      return
    }

    startTransition(async () => {
      try {
        await addIskontoKurali(okul_id, {
          yayinevi_id: kapsam === 'yayinevi' ? seciliYayineviId : undefined,
          urun_id: kapsam === 'urun' ? seciliUrun?.id : undefined,
          iskonto_oran: iskontoTipi === 'oran' ? parseFloat(iskontoOran) : undefined,
          sabit_fiyat: iskontoTipi === 'sabit' ? parseFloat(sabitFiyat) : undefined,
          notlar: notlar || undefined,
        })
        router.push(`/okullar/${okul_id}`)
      } catch {
        setHata('İskonto kuralı eklenirken hata oluştu')
      }
    })
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/okullar/${okul_id}`}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Okul Detayı
          </Link>
        </Button>
      </div>

      <h1 className="text-2xl font-bold text-gray-900">İskonto Kuralı Ekle</h1>

      <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-6 space-y-5">
        {/* Kapsam */}
        <div className="space-y-2">
          <Label>Kapsam</Label>
          <div className="flex gap-2">
            {(['yayinevi', 'urun', 'genel'] as const).map((k) => (
              <button
                key={k}
                onClick={() => { setKapsam(k); setSeciliYayineviId(''); setSeciliUrun(null); setUrunArama('') }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                  kapsam === k ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {k === 'yayinevi' ? 'Yayınevi Bazlı' : k === 'urun' ? 'Ürün Bazlı' : 'Tüm Ürünler'}
              </button>
            ))}
          </div>
        </div>

        {/* Yayınevi Seçimi */}
        {kapsam === 'yayinevi' && (
          <div className="space-y-1">
            <Label>Yayınevi *</Label>
            <Select value={seciliYayineviId} onValueChange={setSeciliYayineviId}>
              <SelectTrigger>
                <SelectValue placeholder="Yayınevi seçin..." />
              </SelectTrigger>
              <SelectContent>
                {yayinevleri.map((y) => (
                  <SelectItem key={y.id} value={y.id}>{y.ad} ({y.kod})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Ürün Seçimi */}
        {kapsam === 'urun' && (
          <div className="space-y-1">
            <Label>Ürün *</Label>
            {seciliUrun ? (
              <div className="flex items-center gap-3 p-3 rounded-lg border border-blue-200 bg-blue-50">
                <div className="flex-1">
                  <div className="text-sm font-medium">{seciliUrun.ad}</div>
                  <div className="text-xs text-gray-400">{seciliUrun.urun_kodu}</div>
                </div>
                <button onClick={() => setSeciliUrun(null)} className="text-sm text-red-500 hover:text-red-700">
                  Değiştir
                </button>
              </div>
            ) : (
              <div className="relative">
                <Input
                  value={urunArama}
                  onChange={(e) => setUrunArama(e.target.value)}
                  placeholder="Ürün adı veya kodu ile arayın..."
                />
                {aramaUrunler.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {aramaUrunler.map((u) => (
                      <button
                        key={u.id}
                        onClick={() => { setSeciliUrun(u); setUrunArama(''); setAramaUrunler([]) }}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 border-b border-gray-100 last:border-0"
                      >
                        <span className="font-medium">{u.ad}</span>
                        <span className="text-gray-400 ml-2 text-xs">{u.urun_kodu}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* İskonto Tipi */}
        <div className="space-y-2">
          <Label>İskonto Tipi</Label>
          <div className="flex gap-2">
            <button
              onClick={() => setIskontoTipi('oran')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                iskontoTipi === 'oran' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              % Yüzde İskonto
            </button>
            <button
              onClick={() => setIskontoTipi('sabit')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                iskontoTipi === 'sabit' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              ₺ Sabit Fiyat
            </button>
          </div>
        </div>

        {iskontoTipi === 'oran' ? (
          <div className="space-y-1">
            <Label htmlFor="oran">İskonto Oranı (%) *</Label>
            <div className="flex items-center gap-2">
              <Input
                id="oran"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={iskontoOran}
                onChange={(e) => setIskontoOran(e.target.value)}
                placeholder="örn. 20"
                className="w-32"
              />
              <span className="text-gray-500">%</span>
              {iskontoOran && (
                <span className="text-sm text-gray-400">
                  100 TL → {(100 * (1 - parseFloat(iskontoOran) / 100)).toFixed(2)} TL
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <Label htmlFor="sabit">Sabit Fiyat (₺) *</Label>
            <Input
              id="sabit"
              type="number"
              min="0"
              step="0.01"
              value={sabitFiyat}
              onChange={(e) => setSabitFiyat(e.target.value)}
              placeholder="0.00"
              className="w-40"
            />
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor="notlar">Notlar</Label>
          <Input
            id="notlar"
            value={notlar}
            onChange={(e) => setNotlar(e.target.value)}
            placeholder="Opsiyonel açıklama"
          />
        </div>

        {hata && <p className="text-sm text-red-600">{hata}</p>}

        <Button onClick={handleSubmit} disabled={isPending} className="w-full">
          {isPending ? 'Ekleniyor...' : 'İskonto Kuralı Ekle'}
        </Button>
      </div>
    </div>
  )
}
