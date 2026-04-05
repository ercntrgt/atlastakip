import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getYayineviSiparis, updateSiparisDurum } from '@/actions/siparis.actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatTarih, formatPara } from '@/lib/utils'
import type { YayineviSiparisDurumu } from '@/types/database.types'
import { ArrowLeft, ArrowRight, Pencil, XCircle, Building2, Truck, School } from 'lucide-react'

const DURUM_ETIKET: Record<YayineviSiparisDurumu, string> = {
  acik: 'Açık',
  kismi_geldi: 'Kısmi Geldi',
  tamamlandi: 'Tamamlandı',
  iptal: 'İptal',
}

const DURUM_RENK: Record<YayineviSiparisDurumu, string> = {
  acik: 'bg-blue-100 text-blue-800',
  kismi_geldi: 'bg-orange-100 text-orange-800',
  tamamlandi: 'bg-green-100 text-green-800',
  iptal: 'bg-red-100 text-red-800',
}

const DURUM_GECIS: Partial<Record<YayineviSiparisDurumu, { etiket: string; hedef: YayineviSiparisDurumu }>> = {
  acik: { etiket: 'Kısmi Geldi İşaretle', hedef: 'kismi_geldi' },
  kismi_geldi: { etiket: 'Tamamlandı İşaretle', hedef: 'tamamlandi' },
}

type Okul = { id: string; ad: string; okul_kodu: string }
type TalepRef = { id: string; talep_no: string; okullar: Okul | null }
type TalepKalem = { id: string; istenen_adet: number; talepler: TalepRef | null }
type Baglanti = { adet: number; talep_kalemleri: TalepKalem | null }
type Kalem = {
  id: string
  istenen_adet: number
  teslim_adet: number | null
  alis_fiyati: number | null
  urunler: { id: string; ad: string; urun_kodu: string; barkod: string | null; yayinevleri: { ad: string } | null } | null
  talep_siparis_baglanti: Baglanti[]
}
type Tedarikci = { id: string; ad: string; yetkili_ad: string | null; yetkili_tel: string | null; yetkili_email: string | null }
type Yayinevi = {
  ad: string; kod: string; yetkili_ad: string | null; yetkili_email: string | null; yetkili_tel: string | null
}

export default async function SiparisDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  let siparis: Awaited<ReturnType<typeof getYayineviSiparis>>
  try {
    siparis = await getYayineviSiparis(id)
  } catch {
    notFound()
  }

  const yayinevi = siparis.yayinevleri as unknown as Yayinevi | null
  const tedarikci = (siparis as unknown as { tedarikciler?: Tedarikci | null }).tedarikciler ?? null
  const kalemler = (siparis.yayinevi_siparis_kalemleri ?? []) as unknown as Kalem[]
  const mevcutDurum = siparis.durum as YayineviSiparisDurumu
  const durumGecis = DURUM_GECIS[mevcutDurum]

  const toplamTutar = kalemler.reduce((acc, k) => acc + (k.alis_fiyati ?? 0) * k.istenen_adet, 0)
  const toplamTeslim = kalemler.reduce((acc, k) => acc + (k.teslim_adet ?? 0), 0)
  const toplamBekleyen = kalemler.reduce((acc, k) => acc + Math.max(0, k.istenen_adet - (k.teslim_adet ?? 0)), 0)

  // Okul bazında toplam adet hesapla (talep_siparis_baglanti üzerinden)
  const okulMap = new Map<string, { okul: Okul; urunler: Map<string, { ad: string; adet: number }>; toplamAdet: number }>()
  for (const kalem of kalemler) {
    for (const b of kalem.talep_siparis_baglanti ?? []) {
      const talep = b.talep_kalemleri?.talepler
      const okul = talep?.okullar
      if (!okul) continue
      if (!okulMap.has(okul.id)) okulMap.set(okul.id, { okul, urunler: new Map(), toplamAdet: 0 })
      const entry = okulMap.get(okul.id)!
      const urunAd = kalem.urunler?.ad ?? '-'
      const urunKey = kalem.urunler?.id ?? kalem.id
      if (!entry.urunler.has(urunKey)) entry.urunler.set(urunKey, { ad: urunAd, adet: 0 })
      entry.urunler.get(urunKey)!.adet += b.adet
      entry.toplamAdet += b.adet
    }
  }
  const okullar = [...okulMap.values()].sort((a, b) => a.okul.ad.localeCompare(b.okul.ad))

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/siparisler">
            <ArrowLeft className="h-4 w-4 mr-1" /> Siparişler
          </Link>
        </Button>
      </div>

      {/* Başlık Kartı */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-gray-900">{siparis.siparis_no}</h1>
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${DURUM_RENK[mevcutDurum]}`}>
                  {DURUM_ETIKET[mevcutDurum]}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-sm text-gray-700">
                <Building2 className="h-3.5 w-3.5 text-gray-400" />
                <span className="font-medium">{yayinevi?.ad ?? '-'}</span>
                {yayinevi?.kod && <span className="text-gray-400">({yayinevi.kod})</span>}
              </div>
              {yayinevi?.yetkili_ad && (
                <div className="text-xs text-gray-500 pl-5">
                  {yayinevi.yetkili_ad}
                  {yayinevi.yetkili_tel ? ` · ${yayinevi.yetkili_tel}` : ''}
                  {yayinevi.yetkili_email ? ` · ${yayinevi.yetkili_email}` : ''}
                </div>
              )}
              <div className="text-xs text-gray-400 pt-1">
                Sipariş Tarihi: <span className="text-gray-600">{formatTarih(siparis.siparis_tarihi)}</span>
                {siparis.tahmini_gelis && (
                  <> · Tahmini Geliş: <span className="text-gray-600">{formatTarih(siparis.tahmini_gelis)}</span></>
                )}
                {siparis.siparis_kanali && (
                  <> · Kanal: <span className="text-gray-600">{siparis.siparis_kanali}</span></>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 min-w-max">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/siparisler/${id}/duzenle`}>
                  <Pencil className="h-4 w-4 mr-1" /> Düzenle
                </Link>
              </Button>
              {durumGecis && (
                <form
                  action={async () => {
                    'use server'
                    await updateSiparisDurum(id, durumGecis.hedef)
                  }}
                >
                  <Button type="submit" className="w-full">
                    {durumGecis.etiket} <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </form>
              )}
              {mevcutDurum === 'acik' && (
                <Button asChild>
                  <Link href={`/depo?siparis_id=${id}`}>
                    Stok Girişi Yap <ArrowRight className="h-4 w-4 ml-1" />
                  </Link>
                </Button>
              )}
              {mevcutDurum !== 'iptal' && mevcutDurum !== 'tamamlandi' && (
                <form
                  action={async () => {
                    'use server'
                    await updateSiparisDurum(id, 'iptal')
                  }}
                >
                  <Button type="submit" variant="outline" size="sm" className="w-full text-red-600 border-red-200 hover:bg-red-50">
                    <XCircle className="h-4 w-4 mr-1" /> İptal Et
                  </Button>
                </form>
              )}
            </div>
          </div>

          {siparis.notlar && (
            <div className="mt-4 pt-4 border-t border-gray-100 text-sm text-gray-600">
              <span className="font-medium">Notlar:</span> {siparis.notlar}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tedarikçi + Özet satırı */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Tedarikçi */}
        <Card>
          <CardContent className="pt-5 pb-5">
            <div className="flex items-start gap-3">
              <Truck className="h-5 w-5 text-gray-400 mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Tedarikçi</div>
                {tedarikci ? (
                  <>
                    <div className="font-semibold text-gray-900">
                      <Link href={`/tedarikciler/${tedarikci.id}`} className="hover:underline text-blue-700">
                        {tedarikci.ad}
                      </Link>
                    </div>
                    {tedarikci.yetkili_ad && (
                      <div className="text-xs text-gray-500">
                        {tedarikci.yetkili_ad}
                        {tedarikci.yetkili_tel ? ` · ${tedarikci.yetkili_tel}` : ''}
                        {tedarikci.yetkili_email ? ` · ${tedarikci.yetkili_email}` : ''}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-sm text-gray-400 italic">Tedarikçi belirtilmemiş</div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Finansal özet */}
        <Card>
          <CardContent className="pt-5 pb-5">
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Sipariş Özeti</div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Toplam Kalem</span>
                <span className="font-medium">{kalemler.length} çeşit</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Toplam Adet</span>
                <span className="font-medium">{kalemler.reduce((s, k) => s + k.istenen_adet, 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Teslim Edilen</span>
                <span className="font-medium text-green-600">{toplamTeslim} adet</span>
              </div>
              {toplamBekleyen > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Bekleyen</span>
                  <span className="font-medium text-orange-600">{toplamBekleyen} adet</span>
                </div>
              )}
              {toplamTutar > 0 && (
                <div className="flex justify-between pt-1.5 border-t border-gray-100 mt-1.5">
                  <span className="font-semibold text-gray-700">Ödenecek Tutar</span>
                  <span className="font-bold text-gray-900">{formatPara(toplamTutar)}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Okul Dağılımı */}
      {okullar.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <School className="h-4 w-4 text-gray-500" />
              Okul Dağılımı
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Okul</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Ürünler</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-600 w-24">Toplam Adet</th>
                </tr>
              </thead>
              <tbody>
                {okullar.map(({ okul, urunler: urunMap, toplamAdet }) => (
                  <tr key={okul.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-2.5">
                      <Link href={`/okullar/${okul.id}`} className="font-medium text-blue-600 hover:underline">
                        {okul.ad}
                      </Link>
                      <div className="text-xs text-gray-400">{okul.okul_kodu}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {[...urunMap.values()].map((u, i) => (
                          <span key={i} className="inline-flex items-center rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-700">
                            {u.ad} <span className="ml-1 font-semibold text-gray-500">×{u.adet}</span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-gray-900">{toplamAdet}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Kalem Tablosu */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Sipariş Kalemleri</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Ürün</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600 w-24">Ürün Kodu</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600 w-20">İstenen</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600 w-20">Teslim</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600 w-20">Bekleyen</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600 w-28">Alış Fiyatı</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600 w-28">Toplam</th>
              </tr>
            </thead>
            <tbody>
              {kalemler.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-400 text-sm">
                    Kalem bulunamadı
                  </td>
                </tr>
              ) : (
                kalemler.map((kalem) => {
                  const ad = kalem.urunler?.ad ?? '-'
                  const kod = kalem.urunler?.urun_kodu ?? ''
                  const alisFiyat = kalem.alis_fiyati ?? 0
                  const teslim = kalem.teslim_adet ?? 0
                  const bekleyen = Math.max(0, kalem.istenen_adet - teslim)
                  const toplam = alisFiyat * kalem.istenen_adet
                  return (
                    <tr key={kalem.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{ad}</div>
                        {kalem.urunler?.barkod && (
                          <div className="text-xs text-gray-400">{kalem.urunler.barkod}</div>
                        )}
                        {kalem.urunler?.yayinevleri?.ad && (
                          <div className="text-xs text-gray-400">{kalem.urunler.yayinevleri.ad}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{kod}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{kalem.istenen_adet}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={teslim >= kalem.istenen_adet ? 'text-green-600 font-medium' : 'text-gray-600'}>
                          {teslim}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {bekleyen > 0
                          ? <span className="text-orange-600 font-medium">{bekleyen}</span>
                          : <span className="text-green-600">✓</span>
                        }
                      </td>
                      <td className="px-4 py-3 text-right text-gray-600">{alisFiyat > 0 ? formatPara(alisFiyat) : '-'}</td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">
                        {toplam > 0 ? formatPara(toplam) : '-'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
            {toplamTutar > 0 && (
              <tfoot>
                <tr className="border-t border-gray-200 bg-gray-50">
                  <td colSpan={6} className="px-4 py-3 text-sm font-semibold text-right text-gray-700">
                    Ödenecek Toplam
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-gray-900">
                    {formatPara(toplamTutar)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
