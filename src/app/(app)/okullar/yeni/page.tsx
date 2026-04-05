'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createOkul } from '@/actions/okul.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'

export default function YeniOkulPage() {
  const router = useRouter()
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [faturaTipi, setFaturaTipi] = useState('e-fatura')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setYukleniyor(true)
    setHata(null)

    try {
      const form = e.currentTarget
      const formData = new FormData(form)
      formData.set('fatura_tipi', faturaTipi)

      await createOkul(formData)
      router.push('/okullar')
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Okul kaydedilemedi. Lütfen tekrar deneyin.')
      setYukleniyor(false)
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/okullar">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Yeni Okul</h1>
          <p className="text-sm text-gray-500">Sisteme yeni okul ekle</p>
        </div>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {hata}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Temel Bilgiler */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Temel Bilgiler</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ad">
                Okul Adı <span className="text-red-500">*</span>
              </Label>
              <Input
                id="ad"
                name="ad"
                required
                placeholder="Okul adını girin"
                disabled={yukleniyor}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="sehir">Şehir</Label>
                <Input
                  id="sehir"
                  name="sehir"
                  placeholder="İstanbul"
                  disabled={yukleniyor}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ilce">İlçe</Label>
                <Input
                  id="ilce"
                  name="ilce"
                  placeholder="Kadıköy"
                  disabled={yukleniyor}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adres">Adres</Label>
              <Textarea
                id="adres"
                name="adres"
                placeholder="Tam adres"
                rows={2}
                disabled={yukleniyor}
              />
            </div>
          </CardContent>
        </Card>

        {/* Yetkili Bilgileri */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Yetkili Bilgileri</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="yetkili_ad">Yetkili Adı</Label>
                <Input
                  id="yetkili_ad"
                  name="yetkili_ad"
                  placeholder="Ad Soyad"
                  disabled={yukleniyor}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="yetkili_tel">Telefon</Label>
                <Input
                  id="yetkili_tel"
                  name="yetkili_tel"
                  type="tel"
                  placeholder="0532 000 00 00"
                  disabled={yukleniyor}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="yetkili_email">E-posta</Label>
                <Input
                  id="yetkili_email"
                  name="yetkili_email"
                  type="email"
                  placeholder="ornek@okul.edu.tr"
                  disabled={yukleniyor}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="whatsapp_tel">WhatsApp</Label>
                <Input
                  id="whatsapp_tel"
                  name="whatsapp_tel"
                  type="tel"
                  placeholder="0532 000 00 00"
                  disabled={yukleniyor}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Fatura & Ödeme Bilgileri */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Fatura &amp; Ödeme Bilgileri</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="vergi_no">Vergi No</Label>
                <Input
                  id="vergi_no"
                  name="vergi_no"
                  placeholder="1234567890"
                  disabled={yukleniyor}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vergi_dairesi">Vergi Dairesi</Label>
                <Input
                  id="vergi_dairesi"
                  name="vergi_dairesi"
                  placeholder="Kadıköy V.D."
                  disabled={yukleniyor}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fatura_tipi">Fatura Tipi</Label>
                <Select
                  value={faturaTipi}
                  onValueChange={setFaturaTipi}
                  disabled={yukleniyor}
                >
                  <SelectTrigger id="fatura_tipi">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="e-fatura">E-Fatura</SelectItem>
                    <SelectItem value="e-arsiv">E-Arşiv</SelectItem>
                    <SelectItem value="kagit">Kağıt Fatura</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="odeme_vadesi_gun">Ödeme Vadesi (Gün)</Label>
                <Input
                  id="odeme_vadesi_gun"
                  name="odeme_vadesi_gun"
                  type="number"
                  min={0}
                  defaultValue={30}
                  disabled={yukleniyor}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notlar */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notlar</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              id="notlar"
              name="notlar"
              placeholder="Okul ile ilgili notlar..."
              rows={3}
              disabled={yukleniyor}
            />
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" asChild disabled={yukleniyor}>
            <Link href="/okullar">İptal</Link>
          </Button>
          <Button type="submit" disabled={yukleniyor}>
            {yukleniyor ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Kaydediliyor...
              </>
            ) : (
              'Okulu Kaydet'
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
