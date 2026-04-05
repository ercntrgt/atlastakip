import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTalep, updateTalepDurum, iptalTalep, deleteTalep } from '@/actions/talep.actions'
import { redirect } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatTarih, formatPara, TALEP_DURUM_ETIKET, TALEP_DURUM_RENK } from '@/lib/utils'
import type { TalepDurumu } from '@/types/database.types'
import { ArrowLeft, ArrowRight, Pencil, XCircle, Trash2 } from 'lucide-react'

type DurumGecis = {
  etiket: string
  hedef: TalepDurumu
  variant?: 'default' | 'destructive' | 'outline' | 'secondary'
}

const DURUM_GECIS: Partial<Record<TalepDurumu, DurumGecis>> = {
  talep_alindi: { etiket: 'Sipariş Aç', hedef: 'siparis_acildi' },
  siparis_acildi: { etiket: 'Ürün Bekleniyor İşaretle', hedef: 'urun_bekleniyor' },
  urun_geldi: { etiket: 'Okul İçin Ayır', hedef: 'okul_icin_ayrildi' },
  kargoya_verildi: { etiket: 'Teslim Edildi İşaretle', hedef: 'teslim_edildi' },
}

// Link gerektiren durumlar
const DURUM_LINK: Partial<Record<TalepDurumu, { etiket: string; href: string }>> = {
  okul_icin_ayrildi: { etiket: 'Sevkiyat Oluştur', href: '/sevkiyat/yeni' },
  teslim_edildi: { etiket: 'Fatura Kes', href: '/fatura' },
}

export default async function TalepDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  let talep: Awaited<ReturnType<typeof getTalep>>
  try {
    talep = await getTalep(id)
  } catch {
    notFound()
  }

  const okul = talep.okullar as unknown as {
    ad: string
    okul_kodu: string
    sehir: string | null
    yetkili_ad: string | null
    yetkili_tel: string | null
  } | null

  type Kalem = {
    id: string
    istenen_adet: number
    birim_fiyat: number | null
    iskonto_oran: number | null
    toplam_tutar: number | null
    urunler: { ad: string; urun_kodu: string; liste_fiyati: number } | null
    setler: { ad: string; set_kodu: string } | null
  }

  const kalemler = (talep.talep_kalemleri ?? []) as unknown as Kalem[]

  const toplamTutar = kalemler.reduce((acc, k) => {
    const tutar = k.toplam_tutar ?? (k.birim_fiyat ?? 0) * k.istenen_adet
    return acc + tutar
  }, 0)

  const toplamHesapla = kalemler.reduce((acc, k) => {
    const fiyat = k.birim_fiyat ?? 0
    return acc + fiyat * k.istenen_adet
  }, 0)

  const mevcutDurum = talep.durum as TalepDurumu
  const durumGecis = DURUM_GECIS[mevcutDurum]
  const durumLink = DURUM_LINK[mevcutDurum]

  return (
    <div className="space-y-6">
      {/* Üst Bar */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/talepler">
            <ArrowLeft className="h-4 w-4 mr-1" /> Talepler
          </Link>
        </Button>
      </div>

      {/* Başlık Kartı */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-gray-900">{talep.talep_no}</h1>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    TALEP_DURUM_RENK[mevcutDurum]
                  }`}
                >
                  {TALEP_DURUM_ETIKET[mevcutDurum]}
                </span>
              </div>
              <div className="text-sm text-gray-700">
                <span className="font-medium">{okul?.ad ?? '-'}</span>
                {okul?.sehir && <span className="text-gray-400"> · {okul.sehir}</span>}
              </div>
              {okul?.yetkili_ad && (
                <div className="text-xs text-gray-500">
                  {okul.yetkili_ad}
                  {okul.yetkili_tel ? ` · ${okul.yetkili_tel}` : ''}
                </div>
              )}
              <div className="text-xs text-gray-400">
                Talep Tarihi: {formatTarih(talep.talep_tarihi)}
                {talep.istenen_tarih && (
                  <span> · İstenen: {formatTarih(talep.istenen_tarih)}</span>
                )}
              </div>
            </div>

            {/* Durum Aksiyon Butonları */}
            <div className="flex flex-col gap-2 min-w-max">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/talepler/${id}/duzenle`}>
                  <Pencil className="h-4 w-4 mr-1" /> Düzenle
                </Link>
              </Button>
              {durumGecis && (
                <form
                  action={async () => {
                    'use server'
                    await updateTalepDurum(id, durumGecis.hedef)
                  }}
                >
                  <Button type="submit" className="w-full">
                    {durumGecis.etiket} <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </form>
              )}
              {durumLink && (
                <Button asChild>
                  <Link href={`${durumLink.href}?talep_id=${id}`}>
                    {durumLink.etiket} <ArrowRight className="h-4 w-4 ml-1" />
                  </Link>
                </Button>
              )}
              {mevcutDurum !== 'kapandi' && (
                <form
                  action={async () => {
                    'use server'
                    await iptalTalep(id)
                  }}
                >
                  <Button type="submit" variant="outline" size="sm" className="w-full text-red-600 border-red-200 hover:bg-red-50">
                    <XCircle className="h-4 w-4 mr-1" /> İptal Et
                  </Button>
                </form>
              )}
              {(mevcutDurum === 'talep_alindi' || mevcutDurum === 'kapandi') && (
                <form
                  action={async () => {
                    'use server'
                    await deleteTalep(id)
                    redirect('/talepler')
                  }}
                >
                  <Button type="submit" variant="outline" size="sm" className="w-full text-red-600 border-red-200 hover:bg-red-50">
                    <Trash2 className="h-4 w-4 mr-1" /> Sil
                  </Button>
                </form>
              )}
            </div>
          </div>

          {(talep.aciklama || talep.notlar) && (
            <div className="mt-4 pt-4 border-t border-gray-100 space-y-1 text-sm text-gray-600">
              {talep.aciklama && <p><span className="font-medium">Açıklama:</span> {talep.aciklama}</p>}
              {talep.notlar && <p><span className="font-medium">Notlar:</span> {talep.notlar}</p>}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Kalem Tablosu */}
      <Card>
        <CardHeader>
          <CardTitle>Ürün Kalemleri</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Ürün / Set</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-20">Adet</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-28">Birim Fiyat</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-24">İskonto</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600 w-28">Toplam</th>
              </tr>
            </thead>
            <tbody>
              {kalemler.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">
                    Kalem bulunamadı
                  </td>
                </tr>
              ) : (
                kalemler.map((kalem) => {
                  const ad = kalem.urunler?.ad ?? kalem.setler?.ad ?? '-'
                  const kod = kalem.urunler?.urun_kodu ?? kalem.setler?.set_kodu ?? ''
                  const adet = kalem.istenen_adet
                  const birimFiyat = kalem.birim_fiyat ?? kalem.urunler?.liste_fiyati ?? 0
                  const toplam = kalem.toplam_tutar ?? birimFiyat * adet
                  return (
                    <tr
                      key={kalem.id}
                      className="border-b border-gray-100 last:border-0"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{ad}</div>
                        {kod && <div className="text-xs text-gray-400">{kod}</div>}
                      </td>
                      <td className="px-4 py-3 text-gray-700">{adet}</td>
                      <td className="px-4 py-3 text-gray-700">{formatPara(birimFiyat)}</td>
                      <td className="px-4 py-3 text-gray-500">
                        {kalem.iskonto_oran ? `%${kalem.iskonto_oran}` : '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">
                        {formatPara(toplam)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t border-gray-200 bg-gray-50">
                <td colSpan={4} className="px-4 py-3 text-sm font-semibold text-right text-gray-700">
                  Genel Toplam
                </td>
                <td className="px-4 py-3 text-right font-bold text-gray-900">
                  {formatPara(toplamHesapla)}
                </td>
              </tr>
            </tfoot>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
