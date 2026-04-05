'use client'

import { useRouter, usePathname } from 'next/navigation'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface Yayinevi { id: string; ad: string; kod: string }
interface Tedarikci { id: string; ad: string; kod: string }

interface UrunFiltreProps {
  yayinevleri: Yayinevi[]
  tedarikciler?: Tedarikci[]
  seviyeListesi: string[]
  seciliYayinevi: string
  seciliSeviye: string
  seciliTedarikci?: string
}

export default function UrunFiltre({
  yayinevleri,
  tedarikciler = [],
  seviyeListesi,
  seciliYayinevi,
  seciliSeviye,
  seciliTedarikci = '',
}: UrunFiltreProps) {
  const router = useRouter()
  const pathname = usePathname()

  function guncelle(key: string, value: string) {
    const params = new URLSearchParams()
    if (key !== 'yayinevi' && seciliYayinevi) params.set('yayinevi', seciliYayinevi)
    if (key !== 'seviye' && seciliSeviye) params.set('seviye', seciliSeviye)
    if (key !== 'tedarikci' && seciliTedarikci) params.set('tedarikci', seciliTedarikci)
    if (value) params.set(key, value)
    const sorgu = params.toString()
    router.push(sorgu ? `${pathname}?${sorgu}` : pathname)
  }

  function temizle() { router.push(pathname) }

  const filtreAktif = seciliYayinevi || seciliSeviye || seciliTedarikci

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select
        value={seciliYayinevi || '__hepsi__'}
        onValueChange={(v) => guncelle('yayinevi', v === '__hepsi__' ? '' : v)}
      >
        <SelectTrigger className="w-48">
          <SelectValue placeholder="Tüm Yayınevleri" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__hepsi__">Tüm Yayınevleri</SelectItem>
          {yayinevleri.map((y) => (
            <SelectItem key={y.id} value={y.id}>{y.ad}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {tedarikciler.length > 0 && (
        <Select
          value={seciliTedarikci || '__hepsi__'}
          onValueChange={(v) => guncelle('tedarikci', v === '__hepsi__' ? '' : v)}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Tüm Tedarikçiler" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__hepsi__">Tüm Tedarikçiler</SelectItem>
            {tedarikciler.map((t) => (
              <SelectItem key={t.id} value={t.id}>{t.ad}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Select
        value={seciliSeviye || '__hepsi__'}
        onValueChange={(v) => guncelle('seviye', v === '__hepsi__' ? '' : v)}
      >
        <SelectTrigger className="w-40">
          <SelectValue placeholder="Tüm Seviyeler" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__hepsi__">Tüm Seviyeler</SelectItem>
          {seviyeListesi.map((s) => (
            <SelectItem key={s} value={s}>{s}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {filtreAktif && (
        <Button variant="ghost" size="sm" onClick={temizle}>
          <X className="h-3.5 w-3.5 mr-1" />
          Filtreyi Temizle
        </Button>
      )}
    </div>
  )
}
