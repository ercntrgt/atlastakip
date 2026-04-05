'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createYayinevi } from '@/actions/yayinevi.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default function YeniYayineviPage() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState('')

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    if (!(formData.get('ad') as string)?.trim()) {
      setHata('Yayınevi adı zorunlu')
      return
    }
    startTransition(async () => {
      try {
        await createYayinevi(formData)
        router.push('/yayinevleri')
      } catch {
        setHata('Yayınevi oluşturulurken hata oluştu')
      }
    })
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

      <h1 className="text-2xl font-bold text-gray-900">Yeni Yayınevi</h1>

      <form onSubmit={handleSubmit} className="rounded-lg border border-gray-200 bg-white shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="ad">Yayınevi Adı *</Label>
            <Input id="ad" name="ad" required placeholder="Yayınevi adı" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="kod">Kod</Label>
            <Input id="kod" name="kod" placeholder="Otomatik oluşturulur" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="yetkili_ad">Yetkili Adı</Label>
            <Input id="yetkili_ad" name="yetkili_ad" placeholder="Yetkili kişi" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="yetkili_tel">Yetkili Telefon</Label>
            <Input id="yetkili_tel" name="yetkili_tel" placeholder="0xxx xxx xx xx" />
          </div>
          <div className="space-y-1 col-span-2">
            <Label htmlFor="yetkili_email">Yetkili Email</Label>
            <Input id="yetkili_email" name="yetkili_email" type="email" placeholder="email@yayinevi.com" />
          </div>
          <div className="space-y-1 col-span-2">
            <Label htmlFor="adres">Adres</Label>
            <Input id="adres" name="adres" placeholder="Adres" />
          </div>
          <div className="space-y-1 col-span-2">
            <Label htmlFor="notlar">Notlar</Label>
            <Input id="notlar" name="notlar" placeholder="Opsiyonel" />
          </div>
        </div>

        {hata && <p className="text-sm text-red-600">{hata}</p>}

        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? 'Oluşturuluyor...' : 'Yayınevi Oluştur'}
        </Button>
      </form>
    </div>
  )
}
