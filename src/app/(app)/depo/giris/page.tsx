'use client'

import { useState, useTransition } from 'react'
import { stokGiris } from '@/actions/depo.actions'
import { getStokAnlik } from '@/actions/depo.actions'
import { useBarkodScanner } from '@/hooks/use-barkod-scanner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, CheckCircle2, Scan, Package } from 'lucide-react'
import Link from 'next/link'

type StokSatir = Awaited<ReturnType<typeof getStokAnlik>>[number]

export default function DepoGirisPage() {
  const [barkod, setBarkod] = useState('')
  const [bulunanUrun, setBulunanUrun] = useState<StokSatir | null>(null)
  const [adet, setAdet] = useState('1')
  const [notlar, setNotlar] = useState('')
  const [sonuclar, setSonuclar] = useState<{ urun: string; adet: number }[]>([])
  const [hata, setHata] = useState('')
  const [isPending, startTransition] = useTransition()

  const barkodAra = async (deger: string) => {
    if (!deger.trim()) return
    setHata('')
    const stoklar = await getStokAnlik(deger.trim())
    const bulunan = stoklar.find(
      (s) => s.barkod === deger.trim() || s.urun_kodu === deger.trim()
    )
    if (bulunan) {
      setBulunanUrun(bulunan)
      setAdet('1')
    } else {
      setBulunanUrun(null)
      setHata(`"${deger}" barkodu/kodu ile ürün bulunamadı`)
    }
  }

  useBarkodScanner({
    onScan: (tarananBarkod) => {
      setBarkod(tarananBarkod)
      barkodAra(tarananBarkod)
    },
  })

  const handleGiris = () => {
    if (!bulunanUrun || !adet) return
    const adetSayi = parseInt(adet)
    if (isNaN(adetSayi) || adetSayi <= 0) {
      setHata('Geçerli bir adet girin')
      return
    }

    startTransition(async () => {
      try {
        await stokGiris({
          urun_id: bulunanUrun.urun_id,
          adet: adetSayi,
          barkod_okuma: barkod || undefined,
          notlar: notlar || undefined,
        })
        setSonuclar((prev) => [{ urun: bulunanUrun.ad, adet: adetSayi }, ...prev])
        setBarkod('')
        setBulunanUrun(null)
        setAdet('1')
        setNotlar('')
        setHata('')
      } catch {
        setHata('Stok girişi sırasında hata oluştu')
      }
    })
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/depo">
            <ArrowLeft className="h-4 w-4 mr-1" /> Depo
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Ürün Girişi</h1>
        <p className="text-sm text-gray-500 mt-1">Barkod okuyucu ile veya manuel giriş yapın</p>
      </div>

      {/* Barkod Girişi */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm text-blue-700 bg-blue-50 rounded-lg p-3">
          <Scan className="h-4 w-4 flex-shrink-0" />
          <span>Barkod okuyucuyu herhangi bir alana odaklanmadan kullanabilirsiniz. Sayfa odağında iken otomatik yakalar.</span>
        </div>

        <div className="space-y-2">
          <Label htmlFor="barkod">Barkod / Ürün Kodu</Label>
          <div className="flex gap-2">
            <Input
              id="barkod"
              value={barkod}
              onChange={(e) => setBarkod(e.target.value)}
              placeholder="Barkod veya ürün kodu"
              onKeyDown={(e) => {
                if (e.key === 'Enter') barkodAra(barkod)
              }}
            />
            <Button variant="outline" onClick={() => barkodAra(barkod)}>
              Ara
            </Button>
          </div>
        </div>

        {hata && (
          <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{hata}</p>
        )}

        {bulunanUrun && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 space-y-4">
            <div className="flex items-start gap-3">
              <Package className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <div className="font-semibold text-gray-900">{bulunanUrun.ad}</div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {bulunanUrun.urun_kodu} · {bulunanUrun.yayinevi}
                  {bulunanUrun.seviye ? ` · ${bulunanUrun.seviye}` : ''}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Mevcut stok: <span className="font-medium">{bulunanUrun.mevcut_stok}</span> adet
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="adet">Giriş Adedi</Label>
                <Input
                  id="adet"
                  type="number"
                  min="1"
                  value={adet}
                  onChange={(e) => setAdet(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="notlar">Not (opsiyonel)</Label>
                <Input
                  id="notlar"
                  value={notlar}
                  onChange={(e) => setNotlar(e.target.value)}
                  placeholder="Sipariş no vs."
                />
              </div>
            </div>

            <Button onClick={handleGiris} disabled={isPending} className="w-full">
              {isPending ? 'Kaydediliyor...' : 'Stok Girişi Yap'}
            </Button>
          </div>
        )}
      </div>

      {/* Son İşlemler */}
      {sonuclar.length > 0 && (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-4">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">Bu Oturumdaki Girişler</h2>
          <div className="space-y-2">
            {sonuclar.map((s, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                <span className="text-gray-700">{s.urun}</span>
                <span className="text-gray-400">+{s.adet} adet</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
