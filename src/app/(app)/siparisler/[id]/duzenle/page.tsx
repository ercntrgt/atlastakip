'use client'

import { useState, useEffect, useTransition } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { getYayineviSiparis, updateYayineviSiparis, updateSiparisDurum } from '@/actions/siparis.actions'
import { getTedarikciler } from '@/actions/tedarikci.actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

type Siparis = Awaited<ReturnType<typeof getYayineviSiparis>>
type Tedarikci = { id: string; ad: string }

export default function SiparisDuzenlePage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const [isPending, startTransition] = useTransition()
  const [siparis, setSiparis] = useState<Siparis | null>(null)
  const [tedarikciler, setTedarikciler] = useState<Tedarikci[]>([])
  const [hata, setHata] = useState('')

  const [tahminiGelis, setTahminiGelis] = useState('')
  const [siparisKanali, setSiparisKanali] = useState('')
  const [durum, setDurum] = useState('')
  const [notlar, setNotlar] = useState('')
  const [tedarikciId, setTedarikciId] = useState('')

  useEffect(() => {
    getTedarikciler().then((data) => setTedarikciler(data as Tedarikci[])).catch(() => {})
    getYayineviSiparis(id).then((s) => {
      setSiparis(s)
      setTahminiGelis(s.tahmini_gelis ?? '')
      setSiparisKanali(s.siparis_kanali ?? 'email')
      setDurum(s.durum)
      setNotlar(s.notlar ?? '')
      const ted = (s as unknown as { tedarikciler?: { id: string } | null }).tedarikciler
      setTedarikciId(ted?.id ?? '__yok__')
    }).catch(() => setHata('Sipariş bulunamadı'))
  }, [id])

  const handleSubmit = () => {
    startTransition(async () => {
      try {
        await updateYayineviSiparis(id, {
          tahmini_gelis: tahminiGelis || undefined,
          siparis_kanali: siparisKanali || undefined,
          notlar: notlar || undefined,
          tedarikci_id: tedarikciId === '__yok__' ? null : tedarikciId || null,
        })
        if (siparis && durum !== siparis.durum) {
          await updateSiparisDurum(id, durum)
        }
        router.push(`/siparisler/${id}`)
      } catch {
        setHata('Güncelleme sırasında hata oluştu')
      }
    })
  }

  if (!siparis && !hata) {
    return <div className="p-8 text-center text-gray-400">Yükleniyor...</div>
  }

  const yayinevi = siparis?.yayinevleri as unknown as { ad: string } | null

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/siparisler/${id}`}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Detay
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Sipariş Düzenle</h1>
        <p className="text-sm text-gray-500 mt-1">
          {siparis?.siparis_no} — {yayinevi?.ad ?? '-'}
        </p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label>Durum</Label>
            <Select value={durum} onValueChange={setDurum}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="acik">Açık</SelectItem>
                <SelectItem value="kismi_geldi">Kısmi Geldi</SelectItem>
                <SelectItem value="tamamlandi">Tamamlandı</SelectItem>
                <SelectItem value="iptal">İptal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Sipariş Kanalı</Label>
            <Select value={siparisKanali} onValueChange={setSiparisKanali}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="telefon">Telefon</SelectItem>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
                <SelectItem value="portal">Portal</SelectItem>
                <SelectItem value="diger">Diğer</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Tahmini Geliş Tarihi</Label>
            <Input
              type="date"
              value={tahminiGelis}
              onChange={(e) => setTahminiGelis(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Tedarikçi</Label>
            <Select value={tedarikciId} onValueChange={setTedarikciId}>
              <SelectTrigger><SelectValue placeholder="Seçiniz..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__yok__">— Belirtilmemiş —</SelectItem>
                {tedarikciler.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.ad}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1">
          <Label>Notlar</Label>
          <Input
            value={notlar}
            onChange={(e) => setNotlar(e.target.value)}
            placeholder="Opsiyonel"
          />
        </div>

        {hata && <p className="text-sm text-red-600">{hata}</p>}

        <Button onClick={handleSubmit} disabled={isPending} className="w-full">
          {isPending ? 'Kaydediliyor...' : 'Kaydet'}
        </Button>
      </div>
    </div>
  )
}
