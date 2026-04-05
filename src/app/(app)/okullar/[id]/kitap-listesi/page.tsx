import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getOkul, getOkulKitapListesi, getOkulKitapSablonlari, removeKitapSablonu } from '@/actions/okul.actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Plus, BookOpen, Trash2 } from 'lucide-react'
import { formatPara } from '@/lib/utils'
import KitapSablonEkle from './_components/kitap-sablon-ekle'

export default async function OkulKitapListesiPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  let okul: Awaited<ReturnType<typeof getOkul>>
  try {
    okul = await getOkul(id)
  } catch {
    notFound()
  }

  type UrunOzet = { urun_id: string; urun_ad: string; urun_kodu: string; yayinevi: string; toplam_adet: number; son_fiyat: number | null; talep_sayisi: number }
  type KitapListesi = Record<string, UrunOzet[]>

  const [kitapListesi, sablonlar] = await Promise.all([
    getOkulKitapListesi(id).catch(() => ({} as KitapListesi)),
    getOkulKitapSablonlari(id).catch(() => []),
  ])

  const yillar = Object.keys(kitapListesi as KitapListesi)

  // Sablonları yıla göre grupla
  type Sablon = Awaited<ReturnType<typeof getOkulKitapSablonlari>>[number]
  const sablonYilGruplari = new Map<number, Sablon[]>()
  for (const s of sablonlar) {
    if (!sablonYilGruplari.has(s.yil)) sablonYilGruplari.set(s.yil, [])
    sablonYilGruplari.get(s.yil)!.push(s)
  }
  const sablonYillar = [...sablonYilGruplari.keys()].sort((a, b) => b - a)

  const buYil = new Date().getFullYear()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/okullar/${id}`}>
              <ArrowLeft className="h-4 w-4 mr-1" /> {okul.ad}
            </Link>
          </Button>
        </div>
        <Button asChild>
          <Link href={`/talepler/yeni?okul_id=${id}`}>
            <Plus className="h-4 w-4 mr-2" />
            Yeni Talep Oluştur
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Kitap Listesi</h1>
        <p className="text-sm text-gray-500 mt-1">
          {okul.ad} — yıl bazlı kitap listesi
        </p>
      </div>

      {/* Manuel Kitap Ekleme */}
      <KitapSablonEkle okulId={id} buYil={buYil} />

      {/* Manuel eklenen şablonlar */}
      {sablonYillar.map((yil) => {
        const sabList = sablonYilGruplari.get(yil)!
        return (
          <Card key={`sablon_${yil}`}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">
                {yil} — Kitap Listesi
                <span className="ml-2 text-sm font-normal text-gray-400">
                  {sabList.length} ürün (manuel)
                </span>
              </CardTitle>
              <Button size="sm" variant="outline" asChild>
                <Link href={`/talepler/yeni?okul_id=${id}&sablon_yil=${yil}`}>
                  <Plus className="h-4 w-4 mr-1" />
                  Bu Listeden Talep Oluştur
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-2 font-medium text-gray-600">Ürün</th>
                    <th className="text-left px-4 py-2 font-medium text-gray-600">Yayınevi</th>
                    <th className="text-left px-4 py-2 font-medium text-gray-600 w-20">Adet</th>
                    <th className="text-right px-4 py-2 font-medium text-gray-600 w-28">Fiyat</th>
                    <th className="w-10 px-4 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {sabList.map((s) => {
                    const urun = s.urunler as unknown as { id: string; ad: string; urun_kodu: string; liste_fiyati: number; yayinevleri: { ad: string } | null } | null
                    return (
                      <tr key={s.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                        <td className="px-4 py-2">
                          <div className="font-medium text-gray-900">{urun?.ad ?? '-'}</div>
                          <div className="text-xs text-gray-400">{urun?.urun_kodu}</div>
                        </td>
                        <td className="px-4 py-2 text-gray-500">{(urun?.yayinevleri as unknown as { ad: string } | null)?.ad ?? '-'}</td>
                        <td className="px-4 py-2 text-gray-700">{s.adet}</td>
                        <td className="px-4 py-2 text-right text-gray-700">
                          {urun?.liste_fiyati != null ? formatPara(urun.liste_fiyati) : '-'}
                        </td>
                        <td className="px-4 py-2 text-center">
                          <form action={async () => {
                            'use server'
                            await removeKitapSablonu(s.id, id)
                          }}>
                            <button type="submit" className="text-gray-300 hover:text-red-500 transition-colors">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </form>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )
      })}

      {/* Talep geçmişinden gelen kitap listesi */}
      {yillar.length === 0 && sablonlar.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <BookOpen className="h-10 w-10 mx-auto mb-3 text-gray-300" />
            <p className="text-gray-500">Bu okul için henüz kayıt yok.</p>
            <p className="text-gray-400 text-sm mt-1">Yukarıdan manuel kitap ekleyebilir veya yeni talep oluşturabilirsiniz.</p>
          </CardContent>
        </Card>
      ) : yillar.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">Talep Geçmişi</h2>
          {yillar.map((yil) => {
            const urunler = (kitapListesi as KitapListesi)[yil]
            const toplamAdet = urunler.reduce((s: number, u: UrunOzet) => s + u.toplam_adet, 0)
            return (
              <Card key={yil}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-base">
                    {yil} Yılı
                    <span className="ml-2 text-sm font-normal text-gray-400">
                      {urunler.length} ürün · toplam {toplamAdet} adet
                    </span>
                  </CardTitle>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/talepler/yeni?okul_id=${id}&sablon_yil=${yil}`}>
                      <Plus className="h-4 w-4 mr-1" />
                      Bu Listeden Talep Oluştur
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 bg-gray-50">
                        <th className="text-left px-4 py-2 font-medium text-gray-600">Ürün</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-600">Yayınevi</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-600 w-20">Toplam Adet</th>
                        <th className="text-left px-4 py-2 font-medium text-gray-600 w-20">Talep Sayısı</th>
                        <th className="text-right px-4 py-2 font-medium text-gray-600 w-28">Son Fiyat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {urunler.map((urun: UrunOzet) => (
                        <tr key={urun.urun_id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                          <td className="px-4 py-2">
                            <div className="font-medium text-gray-900">{urun.urun_ad}</div>
                            <div className="text-xs text-gray-400">{urun.urun_kodu}</div>
                          </td>
                          <td className="px-4 py-2 text-gray-500">{urun.yayinevi}</td>
                          <td className="px-4 py-2 text-gray-700">{urun.toplam_adet}</td>
                          <td className="px-4 py-2 text-gray-500">{urun.talep_sayisi}</td>
                          <td className="px-4 py-2 text-right text-gray-700">
                            {urun.son_fiyat != null ? formatPara(urun.son_fiyat) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
