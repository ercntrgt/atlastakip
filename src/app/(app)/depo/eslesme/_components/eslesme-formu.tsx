'use client'

import { useState, useTransition } from 'react'
import { eslestir } from '@/actions/depo.actions'
import { getTalepler } from '@/actions/talep.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CheckCircle2 } from 'lucide-react'

type Talep = Awaited<ReturnType<typeof getTalepler>>[number]

interface Props {
  hareketId: string
  mevcutAdet: number
  urunId: string
  talepler: Talep[]
}

export function EslesmeFormu({ hareketId, mevcutAdet, urunId, talepler }: Props) {
  const [adetler, setAdetler] = useState<Record<string, number>>({})
  const [tamamlandi, setTamamlandi] = useState(false)
  const [hata, setHata] = useState('')
  const [isPending, startTransition] = useTransition()

  const toplamEslesen = Object.values(adetler).reduce((sum, a) => sum + (a || 0), 0)

  const handleAdetDegistir = (kalemId: string, deger: string) => {
    const sayi = parseInt(deger) || 0
    setAdetler((prev) => ({ ...prev, [kalemId]: sayi }))
  }

  const handleEslestir = () => {
    if (toplamEslesen === 0) {
      setHata('En az bir kalem için adet girin')
      return
    }
    if (toplamEslesen > mevcutAdet) {
      setHata(`Toplam eşleşen adet (${toplamEslesen}) mevcut adeti (${mevcutAdet}) aşamaz`)
      return
    }

    const eslestirmeler = Object.entries(adetler)
      .filter(([, adet]) => adet > 0)
      .map(([kalemId, adet]) => ({ talep_kalem_id: kalemId, adet }))

    startTransition(async () => {
      try {
        await eslestir({ stok_hareket_id: hareketId, eslestirmeler })
        setTamamlandi(true)
        setHata('')
      } catch {
        setHata('Eşleştirme sırasında hata oluştu')
      }
    })
  }

  if (tamamlandi) {
    return (
      <div className="flex items-center gap-2 text-green-700 bg-green-50 rounded px-3 py-2 text-sm">
        <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
        Eşleştirme tamamlandı
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Bekleyen Talepler</p>
      {talepler.map((talep) => {
        const okul = talep.okullar as unknown as { ad: string } | null
        const kalemler = (talep.talep_kalemleri as unknown as { id: string; urun_id: string | null; istenen_adet: number }[])
          ?.filter((k) => k.urun_id === urunId) ?? []

        return kalemler.map((kalem) => (
          <div key={kalem.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-gray-900">{talep.talep_no}</div>
              <div className="text-xs text-gray-500">{okul?.ad} · {kalem.istenen_adet} adet isteniyor</div>
            </div>
            <Input
              type="number"
              min="0"
              max={mevcutAdet}
              placeholder="0"
              className="w-20 text-center"
              value={adetler[kalem.id] || ''}
              onChange={(e) => handleAdetDegistir(kalem.id, e.target.value)}
            />
          </div>
        ))
      })}

      <div className="flex items-center justify-between pt-2">
        <div className="text-sm text-gray-600">
          Toplam: <span className={`font-semibold ${toplamEslesen > mevcutAdet ? 'text-red-600' : 'text-gray-900'}`}>
            {toplamEslesen}
          </span> / {mevcutAdet} adet
        </div>
        <Button
          onClick={handleEslestir}
          disabled={isPending || toplamEslesen === 0 || toplamEslesen > mevcutAdet}
          size="sm"
        >
          {isPending ? 'İşleniyor...' : 'Eşleştir'}
        </Button>
      </div>

      {hata && <p className="text-sm text-red-600">{hata}</p>}
    </div>
  )
}
