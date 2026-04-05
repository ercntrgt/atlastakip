'use client'

import { useState, useEffect, useTransition } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { getYayinevi, updateYayinevi } from '@/actions/yayinevi.actions'
import { getTedarikciler } from '@/actions/tedarikci.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

type Yayinevi = Awaited<ReturnType<typeof getYayinevi>>
type Tedarikci = { id: string; ad: string; kod: string }

export default function YayineviDuzenlePage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const [isPending, startTransition] = useTransition()
  const [yayinevi, setYayinevi] = useState<Yayinevi | null>(null)
  const [tedarikciler, setTedarikciler] = useState<Tedarikci[]>([])
  const [tedarikciId, setTedarikciId] = useState('')
  const [hata, setHata] = useState('')
  const [aktif, setAktif] = useState('true')

  useEffect(() => {
    getYayinevi(id).then((y) => {
      setYayinevi(y)
      setAktif(y.aktif ? 'true' : 'false')
      setTedarikciId(y.tedarikci_id ?? '')
    }).catch(() => setHata('Yayınevi bulunamadı'))
    getTedarikciler().then(setTedarikciler).catch(() => {})
  }, [id])

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    formData.set('aktif', aktif)
    formData.set('tedarikci_id', tedarikciId)
    startTransition(async () => {
      try {
        await updateYayinevi(id, formData)
        router.push('/yayinevleri')
      } catch {
        setHata('Güncelleme sırasında hata oluştu')
      }
    })
  }

  if (!yayinevi && !hata) {
    return <div className="p-8 text-center text-gray-400">Yükleniyor...</div>
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/yayinevleri">
            <ArrowLeft className="h-4 w-4 mr-1" /> Yayınevleri
          </Link>
        </Button>
      </div>

      <h1 className="text-2xl font-bold text-gray-900">Yayınevi Düzenle</h1>

      <form onSubmit={handleSubmit} className="rounded-lg border border-gray-200 bg-white shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="ad">Yayınevi Adı *</Label>
            <Input id="ad" name="ad" required defaultValue={yayinevi?.ad ?? ''} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="kod">Kod</Label>
            <Input id="kod" name="kod" defaultValue={yayinevi?.kod ?? ''} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="yetkili_ad">Yetkili Adı</Label>
            <Input id="yetkili_ad" name="yetkili_ad" defaultValue={yayinevi?.yetkili_ad ?? ''} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="yetkili_tel">Yetkili Telefon</Label>
            <Input id="yetkili_tel" name="yetkili_tel" defaultValue={yayinevi?.yetkili_tel ?? ''} />
          </div>
          <div className="space-y-1 col-span-2">
            <Label htmlFor="yetkili_email">Yetkili Email</Label>
            <Input id="yetkili_email" name="yetkili_email" type="email" defaultValue={yayinevi?.yetkili_email ?? ''} />
          </div>
          {tedarikciler.length > 0 && (
            <div className="space-y-1 col-span-2">
              <Label>Tedarikçi</Label>
              <Select value={tedarikciId} onValueChange={setTedarikciId}>
                <SelectTrigger>
                  <SelectValue placeholder="Tedarikçi seçin (opsiyonel)..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Tedarikçi yok</SelectItem>
                  {tedarikciler.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.ad} ({t.kod})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-400">Bu yayınevinin kitapları hangi tedarikçiden gelir?</p>
            </div>
          )}
          <div className="space-y-1 col-span-2">
            <Label htmlFor="adres">Adres</Label>
            <Input id="adres" name="adres" defaultValue={yayinevi?.adres ?? ''} />
          </div>
          <div className="space-y-1">
            <Label>Durum</Label>
            <Select value={aktif} onValueChange={setAktif}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="true">Aktif</SelectItem>
                <SelectItem value="false">Pasif</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 col-span-2">
            <Label htmlFor="notlar">Notlar</Label>
            <Input id="notlar" name="notlar" defaultValue={yayinevi?.notlar ?? ''} />
          </div>
        </div>

        {hata && <p className="text-sm text-red-600">{hata}</p>}

        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? 'Kaydediliyor...' : 'Kaydet'}
        </Button>
      </form>
    </div>
  )
}
