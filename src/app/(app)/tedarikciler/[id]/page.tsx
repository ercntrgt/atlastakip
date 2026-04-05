import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTedarikci, getTedarikciSiparisler } from '@/actions/tedarikci.actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatTarih, formatPara } from '@/lib/utils'
import { ArrowLeft, Pencil, Package } from 'lucide-react'
import type { YayineviSiparisDurumu } from '@/types/database.types'

const DURUM_RENK: Record<YayineviSiparisDurumu, string> = {
  acik: 'bg-blue-100 text-blue-800',
  kismi_geldi: 'bg-orange-100 text-orange-800',
  tamamlandi: 'bg-green-100 text-green-800',
  iptal: 'bg-red-100 text-red-800',
}
const DURUM_ETIKET: Record<YayineviSiparisDurumu, string> = {
  acik: 'Açık',
  kismi_geldi: 'Kısmi Geldi',
  tamamlandi: 'Tamamlandı',
  iptal: 'İptal',
}

type Kalem = { id: string; istenen_adet: number; teslim_adet: number | null; alis_fiyati: number | null; urunler: { id: string; ad: string; urun_kodu: string } | null }
type Sip = { id: string; siparis_no: string; siparis_tarihi: string; tahmini_gelis: string | null; durum: string; yayinevi_siparis_kalemleri: Kalem[] }

export default async function TedarikciDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  let tedarikci: Awaited<ReturnType<typeof getTedarikci>>
  try {
    tedarikci = await getTedarikci(id)
  } catch {
    notFound()
  }

  const siparisler = (await getTedarikciSiparisler(id).catch(() => [])) as unknown as Sip[]

  // Ürün bazında tüm siparişleri topla
  const urunMap = new Map<string, {
    ad: string; urun_kodu: string
    toplam_istenen: number; toplam_teslim: number
    toplam_tutar: number
    siparisler: Set<string>
  }>()

  for (const sip of siparisler) {
    if (sip.durum === 'iptal') continue
    for (const k of sip.yayinevi_siparis_kalemleri) {
      if (!k.urunler) continue
      const key = k.urunler.id
      if (!urunMap.has(key)) {
        urunMap.set(key, { ad: k.urunler.ad, urun_kodu: k.urunler.urun_kodu, toplam_istenen: 0, toplam_teslim: 0, toplam_tutar: 0, siparisler: new Set() })
      }
      const u = urunMap.get(key)!
      u.toplam_istenen += k.istenen_adet
      u.toplam_teslim += k.teslim_adet ?? 0
      u.toplam_tutar += (k.alis_fiyati ?? 0) * k.istenen_adet
      u.siparisler.add(sip.siparis_no)
    }
  }

  const urunler = [...urunMap.values()].sort((a, b) => b.toplam_istenen - a.toplam_istenen)
  const toplamTutar = siparisler.filter(s => s.durum !== 'iptal').reduce((acc, sip) =>
    acc + sip.yayinevi_siparis_kalemleri.reduce((a, k) => a + (k.alis_fiyati ?? 0) * k.istenen_adet, 0), 0)
  const acikSiparisler = siparisler.filter(s => s.durum === 'acik' || s.durum === 'kismi_geldi')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/tedarikciler">
            <ArrowLeft className="h-4 w-4 mr-1" /> Tedarikçiler
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/tedarikciler/${id}/duzenle`}>
            <Pencil className="h-4 w-4 mr-1" /> Düzenle
          </Link>
        </Button>
      </div>

      {/* Tedarikçi bilgi + özet */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="sm:col-span-2">
          <CardContent className="pt-5 pb-5">
            <div className="flex items-start justify-between">
              <div className="space-y-0.5">
                <h1 className="text-xl font-bold text-gray-900">{tedarikci.ad}</h1>
                <div className="text-sm text-gray-500">{tedarikci.kod}</div>
                {tedarikci.yetkili_ad && (
                  <div className="text-sm text-gray-700 pt-1">
                    {tedarikci.yetkili_ad}
                    {tedarikci.yetkili_tel && <span className="text-gray-400"> · {tedarikci.yetkili_tel}</span>}
                    {tedarikci.yetkili_email && <span className="text-gray-400"> · {tedarikci.yetkili_email}</span>}
                  </div>
                )}
                {tedarikci.adres && <div className="text-xs text-gray-400">{tedarikci.adres}</div>}
              </div>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tedarikci.aktif ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                {tedarikci.aktif ? 'Aktif' : 'Pasif'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 pb-5 space-y-2 text-sm">
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Genel Özet</div>
            <div className="flex justify-between">
              <span className="text-gray-600">Toplam Sipariş</span>
              <span className="font-medium">{siparisler.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Açık / Kısmi</span>
              <span className="font-medium text-orange-600">{acikSiparisler.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Ürün Çeşidi</span>
              <span className="font-medium">{urunler.length}</span>
            </div>
            {toplamTutar > 0 && (
              <div className="flex justify-between pt-2 border-t border-gray-100">
                <span className="font-semibold text-gray-700">Toplam Tutar</span>
                <span className="font-bold text-gray-900">{formatPara(toplamTutar)}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Ürün bazında özet */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4 text-gray-500" />
            Alınan Ürünler (İptal hariç)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {urunler.length === 0 ? (
            <div className="px-4 py-10 text-center text-gray-400 text-sm">Henüz sipariş alınmamış</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Ürün</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600 w-32">Sipariş No(ları)</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-600 w-24">Sipariş</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-600 w-24">Teslim</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-600 w-24">Bekleyen</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-600 w-28">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {urunler.map((u) => {
                  const bekleyen = Math.max(0, u.toplam_istenen - u.toplam_teslim)
                  return (
                    <tr key={u.urun_kodu} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-gray-900">{u.ad}</div>
                        <div className="text-xs text-gray-400">{u.urun_kodu}</div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-500">{[...u.siparisler].join(', ')}</td>
                      <td className="px-4 py-2.5 text-right text-gray-700">{u.toplam_istenen}</td>
                      <td className="px-4 py-2.5 text-right text-green-600">{u.toplam_teslim}</td>
                      <td className={`px-4 py-2.5 text-right font-medium ${bekleyen > 0 ? 'text-orange-600' : 'text-gray-400'}`}>
                        {bekleyen > 0 ? bekleyen : '✓'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-gray-700">
                        {u.toplam_tutar > 0 ? formatPara(u.toplam_tutar) : '-'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-gray-200 bg-gray-50">
                  <td colSpan={2} className="px-4 py-2 text-xs font-semibold text-right text-gray-600">Toplam</td>
                  <td className="px-4 py-2 text-right font-bold text-gray-900">{urunler.reduce((s, u) => s + u.toplam_istenen, 0)}</td>
                  <td className="px-4 py-2 text-right font-bold text-green-600">{urunler.reduce((s, u) => s + u.toplam_teslim, 0)}</td>
                  <td className={`px-4 py-2 text-right font-bold ${urunler.some(u => u.toplam_istenen > u.toplam_teslim) ? 'text-orange-600' : 'text-gray-400'}`}>
                    {(() => { const b = urunler.reduce((s, u) => s + Math.max(0, u.toplam_istenen - u.toplam_teslim), 0); return b > 0 ? b : '✓' })()}
                  </td>
                  <td className="px-4 py-2 text-right font-bold text-gray-900">
                    {toplamTutar > 0 ? formatPara(toplamTutar) : '-'}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Sipariş geçmişi */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Sipariş Geçmişi</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {siparisler.length === 0 ? (
            <div className="px-4 py-10 text-center text-gray-400 text-sm">Sipariş yok</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Sipariş No</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Sipariş Tarihi</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Tahmini Geliş</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Durum</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-600">Kalem</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-600">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {siparisler.map((sip) => {
                  const tutar = sip.yayinevi_siparis_kalemleri.reduce((a, k) => a + (k.alis_fiyati ?? 0) * k.istenen_adet, 0)
                  const durum = sip.durum as YayineviSiparisDurumu
                  return (
                    <tr key={sip.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-2.5">
                        <Link href={`/siparisler/${sip.id}`} className="font-medium text-blue-600 hover:underline">
                          {sip.siparis_no}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-gray-700">{formatTarih(sip.siparis_tarihi)}</td>
                      <td className="px-4 py-2.5 text-gray-500">{sip.tahmini_gelis ? formatTarih(sip.tahmini_gelis) : '-'}</td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${DURUM_RENK[durum]}`}>
                          {DURUM_ETIKET[durum]}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-gray-600">{sip.yayinevi_siparis_kalemleri.length}</td>
                      <td className="px-4 py-2.5 text-right text-gray-700">{tutar > 0 ? formatPara(tutar) : '-'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
