import Link from 'next/link'
import { getYayineviSiparisleri, getTedarikciSiparisOzeti } from '@/actions/siparis.actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus, ShoppingCart, Package } from 'lucide-react'
import { formatTarih, formatPara } from '@/lib/utils'
import type { YayineviSiparisDurumu } from '@/types/database.types'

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

const DURUM_FILTRE: { value: YayineviSiparisDurumu; label: string }[] = [
  { value: 'acik', label: 'Açık' },
  { value: 'kismi_geldi', label: 'Kısmi Geldi' },
  { value: 'tamamlandi', label: 'Tamamlandı' },
  { value: 'iptal', label: 'İptal' },
]

export default async function SiparislerPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string; mod?: string; ozet_durum?: string }>
}) {
  const { durum, mod, ozet_durum } = await searchParams
  const gorunumOzet = mod === 'ozet'
  const ozetTumDurumlar = ozet_durum === 'tum'

  const [siparisler, tedarikciOzeti] = await Promise.all([
    getYayineviSiparisleri(durum).catch(() => []),
    gorunumOzet ? getTedarikciSiparisOzeti(ozetTumDurumlar).catch(() => []) : Promise.resolve([]),
  ])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Yayınevi Siparişleri</h1>
          <p className="text-sm text-gray-500 mt-1">{siparisler.length} sipariş</p>
        </div>
        <Button asChild>
          <Link href="/siparisler/yeni">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Sipariş
          </Link>
        </Button>
      </div>

      {/* Görünüm toggle */}
      <div className="flex gap-2">
        <Link href="/siparisler"
          className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            !gorunumOzet ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}>
          Sipariş Listesi
        </Link>
        <Link href="/siparisler?mod=ozet"
          className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            gorunumOzet ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}>
          <Package className="h-4 w-4 inline mr-1.5" />
          Tedarikçi Bazlı Özet
        </Link>
      </div>

      {gorunumOzet ? (
        /* ── Tedarikçi Bazlı Özet ── */
        <div className="space-y-4">
          {/* Durum filtresi */}
          <div className="flex gap-2">
            <Link href="/siparisler?mod=ozet"
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                !ozetTumDurumlar ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}>
              Açık &amp; Kısmi
            </Link>
            <Link href="/siparisler?mod=ozet&ozet_durum=tum"
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                ozetTumDurumlar ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}>
              Tüm Siparişler
            </Link>
          </div>

          {tedarikciOzeti.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-gray-400">
                <Package className="h-8 w-8 mx-auto mb-2 opacity-40" />
                {ozetTumDurumlar ? 'Sipariş bulunamadı' : 'Açık sipariş yok'}
              </CardContent>
            </Card>
          ) : (
            tedarikciOzeti.map((grup) => {
              type SipKalem = { istenen_adet: number; teslim_adet: number | null; alis_fiyati: number | null; urunler: { id: string; ad: string; urun_kodu: string } | null }
              type SipYayinevi = { ad: string; kod: string }
              type Sip = { id: string; siparis_no: string; siparis_tarihi: string; tahmini_gelis: string | null; durum: string; yayinevleri: SipYayinevi | null; yayinevi_siparis_kalemleri: SipKalem[] }

              // Ürün bazında topla
              const urunMap = new Map<string, { ad: string; urun_kodu: string; toplam_istenen: number; toplam_teslim: number; siparisler: string[] }>()
              for (const sip of grup.siparisler as unknown as Sip[]) {
                for (const kalem of sip.yayinevi_siparis_kalemleri) {
                  if (!kalem.urunler) continue
                  const key = kalem.urunler.id
                  if (!urunMap.has(key)) {
                    urunMap.set(key, { ad: kalem.urunler.ad, urun_kodu: kalem.urunler.urun_kodu, toplam_istenen: 0, toplam_teslim: 0, siparisler: [] })
                  }
                  const u = urunMap.get(key)!
                  u.toplam_istenen += kalem.istenen_adet
                  u.toplam_teslim += kalem.teslim_adet ?? 0
                  if (!u.siparisler.includes(sip.siparis_no)) u.siparisler.push(sip.siparis_no)
                }
              }

              const urunler = [...urunMap.values()].sort((a, b) => b.toplam_istenen - a.toplam_istenen)
              const toplamIstenen = urunler.reduce((s, u) => s + u.toplam_istenen, 0)
              const toplamBekleyen = urunler.reduce((s, u) => s + Math.max(0, u.toplam_istenen - u.toplam_teslim), 0)

              return (
                <Card key={grup.tedarikci_id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{grup.tedarikci_ad}</CardTitle>
                      <div className="text-sm text-gray-500">
                        {grup.siparisler.length} sipariş · {toplamIstenen} adet sipariş
                        {toplamBekleyen > 0 && (
                          <span className="ml-2 text-orange-600 font-medium">{toplamBekleyen} bekliyor</span>
                        )}
                      </div>
                    </div>
                    {/* Sipariş listesi */}
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(grup.siparisler as unknown as Sip[]).map((s) => (
                        <Link key={s.id} href={`/siparisler/${s.id}`}
                          className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium border ${
                            s.durum === 'acik' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-orange-50 text-orange-700 border-orange-200'
                          }`}>
                          {s.siparis_no}
                          {s.tahmini_gelis && <span className="ml-1 text-gray-400">· {formatTarih(s.tahmini_gelis)}</span>}
                        </Link>
                      ))}
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 bg-gray-50">
                          <th className="text-left px-4 py-2 font-medium text-gray-600">Ürün</th>
                          <th className="text-left px-4 py-2 font-medium text-gray-600 w-32">Sipariş No(ları)</th>
                          <th className="text-right px-4 py-2 font-medium text-gray-600 w-24">Sipariş</th>
                          <th className="text-right px-4 py-2 font-medium text-gray-600 w-24">Teslim</th>
                          <th className="text-right px-4 py-2 font-medium text-gray-600 w-24">Bekleyen</th>
                        </tr>
                      </thead>
                      <tbody>
                        {urunler.map((u) => {
                          const bekleyen = Math.max(0, u.toplam_istenen - u.toplam_teslim)
                          return (
                            <tr key={u.urun_kodu} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                              <td className="px-4 py-2">
                                <div className="font-medium text-gray-900">{u.ad}</div>
                                <div className="text-xs text-gray-400">{u.urun_kodu}</div>
                              </td>
                              <td className="px-4 py-2 text-xs text-gray-500">{u.siparisler.join(', ')}</td>
                              <td className="px-4 py-2 text-right text-gray-700">{u.toplam_istenen}</td>
                              <td className="px-4 py-2 text-right text-green-600">{u.toplam_teslim}</td>
                              <td className={`px-4 py-2 text-right font-medium ${bekleyen > 0 ? 'text-orange-600' : 'text-gray-400'}`}>
                                {bekleyen > 0 ? bekleyen : '✓'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-gray-200 bg-gray-50">
                          <td colSpan={2} className="px-4 py-2 text-xs font-semibold text-right text-gray-600">Toplam</td>
                          <td className="px-4 py-2 text-right font-bold text-gray-900">{toplamIstenen}</td>
                          <td className="px-4 py-2 text-right font-bold text-green-600">
                            {urunler.reduce((s, u) => s + u.toplam_teslim, 0)}
                          </td>
                          <td className={`px-4 py-2 text-right font-bold ${toplamBekleyen > 0 ? 'text-orange-600' : 'text-gray-400'}`}>
                            {toplamBekleyen > 0 ? toplamBekleyen : '✓'}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>
      ) : (
        /* ── Sipariş Listesi ── */
        <>
          <div className="flex flex-wrap gap-2">
            <Link href="/siparisler"
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                !durum ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}>
              Tümü
            </Link>
            {DURUM_FILTRE.map((d) => (
              <Link key={d.value} href={`/siparisler?durum=${d.value}`}
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  durum === d.value ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}>
                {d.label}
              </Link>
            ))}
          </div>

          <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Sipariş No</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Yayınevi</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Tedarikçi</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Sipariş Tarihi</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Tahmini Geliş</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Kalemler</th>
                </tr>
              </thead>
              <tbody>
                {siparisler.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                      <ShoppingCart className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      Sipariş bulunamadı
                    </td>
                  </tr>
                ) : (
                  siparisler.map((siparis) => {
                    const yayinevi = siparis.yayinevleri as unknown as {
                      ad: string; kod: string; yetkili_ad: string | null
                      tedarikciler: { id: string; ad: string } | null
                    } | null
                    const kalemSayisi = Array.isArray(siparis.yayinevi_siparis_kalemleri)
                      ? siparis.yayinevi_siparis_kalemleri.length : 0
                    const sipDurum = siparis.durum as YayineviSiparisDurumu
                    return (
                      <tr key={siparis.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3">
                          <Link href={`/siparisler/${siparis.id}`}
                            className="font-medium text-blue-600 hover:text-blue-800 hover:underline">
                            {siparis.siparis_no}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          <div>{yayinevi?.ad ?? '-'}</div>
                          {yayinevi?.yetkili_ad && <div className="text-xs text-gray-400">{yayinevi.yetkili_ad}</div>}
                        </td>
                        <td className="px-4 py-3">
                          {yayinevi?.tedarikciler ? (
                            <span className="text-xs bg-gray-100 text-gray-700 rounded px-1.5 py-0.5">
                              {yayinevi.tedarikciler.ad}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-700">{formatTarih(siparis.siparis_tarihi)}</td>
                        <td className="px-4 py-3 text-gray-700">
                          {siparis.tahmini_gelis ? formatTarih(siparis.tahmini_gelis) : '-'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${DURUM_RENK[sipDurum]}`}>
                            {DURUM_ETIKET[sipDurum]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{kalemSayisi} kalem</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
