import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { updateSevkiyat } from '@/actions/sevkiyat.actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatTarih, formatPara, KARGO_FIRMA_LISTESI } from '@/lib/utils'
import { ArrowLeft, Truck, Package } from 'lucide-react'
import Link from 'next/link'
import type { SevkiyatDurumu } from '@/types/database.types'

const DURUM_ETIKET: Record<SevkiyatDurumu, string> = {
  hazirlaniyor: 'Hazırlanıyor',
  kargoya_verildi: 'Kargoya Verildi',
  teslim_edildi: 'Teslim Edildi',
  iade: 'İade',
}

const DURUM_RENK: Record<SevkiyatDurumu, string> = {
  hazirlaniyor: 'bg-yellow-100 text-yellow-800',
  kargoya_verildi: 'bg-blue-100 text-blue-800',
  teslim_edildi: 'bg-green-100 text-green-800',
  iade: 'bg-red-100 text-red-800',
}

export default async function SevkiyatDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: sev, error } = await supabase
    .from('sevkiyatlar')
    .select(`
      *,
      okullar (ad, sehir, adres, yetkili_ad, yetkili_tel),
      sevkiyat_kalemleri (
        id, sevk_adet,
        talep_kalemleri (
          id, istenen_adet,
          talep_id,
          urunler (ad, urun_kodu),
          setler (ad, set_kodu),
          talepler (talep_no)
        )
      )
    `)
    .eq('id', id)
    .single()

  if (error || !sev) notFound()

  const okul = sev.okullar as unknown as {
    ad: string
    sehir: string | null
    adres: string | null
    yetkili_ad: string | null
    yetkili_tel: string | null
  } | null

  const durum = sev.durum as SevkiyatDurumu
  const kargoFirmaAdi = KARGO_FIRMA_LISTESI.find((f) => f.value === sev.kargo_firmasi)?.label

  type SevKalem = {
    id: string
    sevk_adet: number
    talep_kalemleri: {
      id: string
      istenen_adet: number
      urunler: { ad: string; urun_kodu: string } | null
      setler: { ad: string; set_kodu: string } | null
      talepler: { talep_no: string } | null
    } | null
  }

  const kalemler = (sev.sevkiyat_kalemleri ?? []) as unknown as SevKalem[]

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/sevkiyat">
            <ArrowLeft className="h-4 w-4 mr-1" /> Sevkiyatlar
          </Link>
        </Button>
      </div>

      {/* Başlık */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-gray-900">{sev.sevkiyat_no}</h1>
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${DURUM_RENK[durum]}`}>
                  {DURUM_ETIKET[durum]}
                </span>
              </div>
              <div className="text-sm text-gray-700 font-medium">{okul?.ad}</div>
              {okul?.sehir && <div className="text-xs text-gray-500">{okul.sehir}</div>}
              {okul?.yetkili_ad && (
                <div className="text-xs text-gray-500">
                  {okul.yetkili_ad}{okul.yetkili_tel ? ` · ${okul.yetkili_tel}` : ''}
                </div>
              )}
            </div>

            {/* Durum Geçiş Butonları */}
            <div className="flex flex-col gap-2">
              {durum === 'hazirlaniyor' && (
                <form action={async (formData: FormData) => {
                  'use server'
                  await updateSevkiyat(id, {
                    takip_kodu: formData.get('takip_kodu') as string || undefined,
                    kargo_firmasi: formData.get('kargo_firmasi') as string || undefined,
                    durum: 'kargoya_verildi',
                  })
                }}>
                  <div className="space-y-2">
                    <input name="kargo_firmasi" placeholder="Kargo firması" className="block w-full rounded border border-gray-300 px-2 py-1.5 text-xs" />
                    <input name="takip_kodu" placeholder="Takip kodu" className="block w-full rounded border border-gray-300 px-2 py-1.5 text-xs font-mono" />
                    <Button type="submit" size="sm" className="w-full">
                      <Truck className="h-3.5 w-3.5 mr-1.5" />
                      Kargoya Ver
                    </Button>
                  </div>
                </form>
              )}
              {durum === 'kargoya_verildi' && (
                <form action={async () => {
                  'use server'
                  await updateSevkiyat(id, {
                    durum: 'teslim_edildi',
                    teslim_tarihi: new Date().toISOString().split('T')[0],
                  })
                }}>
                  <Button type="submit" size="sm">
                    Teslim Edildi İşaretle
                  </Button>
                </form>
              )}
              {durum === 'teslim_edildi' && (
                <Button asChild size="sm">
                  <Link href={`/fatura/yeni?sevkiyat_id=${id}`}>
                    Fatura Kes
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {/* Kargo Bilgileri */}
          <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <div className="text-xs text-gray-400">Sevk Tarihi</div>
              <div className="font-medium">{formatTarih(sev.sevk_tarihi)}</div>
            </div>
            {sev.teslim_tarihi && (
              <div>
                <div className="text-xs text-gray-400">Teslim Tarihi</div>
                <div className="font-medium">{formatTarih(sev.teslim_tarihi)}</div>
              </div>
            )}
            {sev.kargo_firmasi && (
              <div>
                <div className="text-xs text-gray-400">Kargo Firması</div>
                <div className="font-medium">{kargoFirmaAdi ?? sev.kargo_firmasi}</div>
              </div>
            )}
            {sev.takip_kodu && (
              <div>
                <div className="text-xs text-gray-400">Takip Kodu</div>
                <div className="font-mono text-xs font-medium">{sev.takip_kodu}</div>
              </div>
            )}
            {sev.kargo_ucreti && (
              <div>
                <div className="text-xs text-gray-400">Kargo Ücreti</div>
                <div className="font-medium">{formatPara(sev.kargo_ucreti)}</div>
              </div>
            )}
          </div>

          {sev.notlar && (
            <p className="mt-3 text-sm text-gray-600 pt-3 border-t border-gray-100">
              <span className="font-medium">Not:</span> {sev.notlar}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Kalemler */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            Sevk Edilen Ürünler
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Ürün</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Talep</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">Sevk Adet</th>
              </tr>
            </thead>
            <tbody>
              {kalemler.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-gray-400 text-sm">
                    Kalem bulunamadı
                  </td>
                </tr>
              ) : (
                kalemler.map((kalem) => {
                  const tk = kalem.talep_kalemleri
                  const urunAdi = tk?.urunler?.ad ?? tk?.setler?.ad ?? 'Bilinmeyen'
                  const urunKod = tk?.urunler?.urun_kodu ?? tk?.setler?.set_kodu ?? ''
                  return (
                    <tr key={kalem.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{urunAdi}</div>
                        {urunKod && <div className="text-xs text-gray-400">{urunKod}</div>}
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-xs">
                        {tk?.talepler?.talep_no ?? '-'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-900">
                        {kalem.sevk_adet}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
