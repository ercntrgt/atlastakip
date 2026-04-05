'use client'

import { useState, useEffect, useTransition } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { getTedarikci, updateTedarikci } from '@/actions/tedarikci.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

type Tedarikci = Awaited<ReturnType<typeof getTedarikci>>

export default function TedarikciDuzenlePage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const [isPending, startTransition] = useTransition()
  const [tedarikci, setTedarikci] = useState<Tedarikci | null>(null)
  const [hata, setHata] = useState('')
  const [aktif, setAktif] = useState('true')

  useEffect(() => {
    getTedarikci(id).then((t) => {
      setTedarikci(t)
      setAktif(t.aktif ? 'true' : 'false')
    }).catch(() => setHata('Tedarikçi bulunamadı'))
  }, [id])

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    formData.set('aktif', aktif)
    startTransition(async () => {
      try {
        await updateTedarikci(id, formData)
        router.push('/tedarikciler')
      } catch {
        setHata('Güncelleme sırasında hata oluştu')
      }
    })
  }

  if (!tedarikci && !hata) return <div className="p-8 text-center text-gray-400">Yükleniyor...</div>

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/tedarikciler"><ArrowLeft className="h-4 w-4 mr-1" /> Tedarikçiler</Link>
        </Button>
      </div>

      <h1 className="text-2xl font-bold text-gray-900">Tedarikçi Düzenle</h1>

      <form onSubmit={handleSubmit} className="rounded-lg border border-gray-200 bg-white shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="ad">Tedarikçi Adı *</Label>
            <Input id="ad" name="ad" required defaultValue={tedarikci?.ad ?? ''} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="kod">Kod</Label>
            <Input id="kod" name="kod" defaultValue={tedarikci?.kod ?? ''} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="yetkili_ad">Yetkili Adı</Label>
            <Input id="yetkili_ad" name="yetkili_ad" defaultValue={tedarikci?.yetkili_ad ?? ''} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="yetkili_tel">Yetkili Telefon</Label>
            <Input id="yetkili_tel" name="yetkili_tel" defaultValue={tedarikci?.yetkili_tel ?? ''} />
          </div>
          <div className="space-y-1 col-span-2">
            <Label htmlFor="yetkili_email">Yetkili Email</Label>
            <Input id="yetkili_email" name="yetkili_email" type="email" defaultValue={tedarikci?.yetkili_email ?? ''} />
          </div>
          <div className="space-y-1 col-span-2">
            <Label htmlFor="adres">Adres</Label>
            <Input id="adres" name="adres" defaultValue={tedarikci?.adres ?? ''} />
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
            <Input id="notlar" name="notlar" defaultValue={tedarikci?.notlar ?? ''} />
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
