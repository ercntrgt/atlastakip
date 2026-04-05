import Link from 'next/link'
import { getSetler } from '@/actions/urun.actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Plus, Layers, BookOpen } from 'lucide-react'
import { formatPara } from '@/lib/utils'
import type { Database } from '@/types/database.types'

type SetRow = Database['public']['Tables']['setler']['Row']
type UrunRow = Database['public']['Tables']['urunler']['Row']
type YayineviRow = Database['public']['Tables']['yayinevleri']['Row']

type SetWithIcerik = SetRow & {
  yayinevleri: Pick<YayineviRow, 'ad'> | null
  set_icerikleri: Array<{
    adet: number
    urunler: Pick<UrunRow, 'ad' | 'urun_kodu' | 'liste_fiyati'> | null
  }>
}

export default async function SetlerPage() {
  let setler: SetWithIcerik[] = []
  let hata: string | null = null

  try {
    setler = (await getSetler()) as unknown as SetWithIcerik[]
  } catch (err) {
    hata = err instanceof Error ? err.message : 'Setler yüklenirken hata oluştu.'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Kitap Setleri</h1>
          <p className="text-sm text-gray-500 mt-1">{setler.length} set tanımlı</p>
        </div>
        <Button asChild>
          <Link href="/urunler/setler/yeni">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Set
          </Link>
        </Button>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {hata}
        </div>
      )}

      {setler.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-gray-400">
            <Layers className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">Henüz set tanımlanmamış</p>
            <p className="text-xs mt-1">Birden fazla kitabı bir araya getirerek set oluşturabilirsiniz.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Set Kodu</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Set Adı</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Seviye</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Yayınevi</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">İçerik</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">Toplam Fiyat</th>
              </tr>
            </thead>
            <tbody>
              {setler.map((set) => {
                const icerikler = set.set_icerikleri ?? []

                const toplamUrun = icerikler.reduce((acc, ic) => acc + (ic.adet ?? 1), 0)
                const kitapSayisi = icerikler.length
                const toplamFiyat = icerikler.reduce((acc, ic) => {
                  return acc + ((ic.urunler?.liste_fiyati ?? 0) * (ic.adet ?? 1))
                }, 0)

                const yayineviAd = (set.yayinevleri as unknown as { ad: string } | null)?.ad

                return (
                  <tr
                    key={set.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/urunler/setler/${set.id}`}
                        className="font-mono text-xs text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        {set.set_kodu}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/urunler/setler/${set.id}`}
                        className="font-medium text-gray-900 hover:text-blue-600"
                      >
                        {set.ad}
                      </Link>
                      {set.notlar && (
                        <p className="text-xs text-gray-400 mt-0.5 truncate max-w-xs">{set.notlar}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {set.seviye ? (
                        <Badge variant="secondary">{set.seviye}</Badge>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{yayineviAd ?? '-'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-gray-600">
                        <BookOpen className="h-3.5 w-3.5 text-gray-400" />
                        <span>
                          {kitapSayisi} kitap türü
                          {toplamUrun !== kitapSayisi && (
                            <span className="text-gray-400 text-xs"> ({toplamUrun} adet)</span>
                          )}
                        </span>
                      </div>
                      {icerikler.length > 0 && (
                        <p className="text-xs text-gray-400 mt-0.5 truncate max-w-xs">
                          {icerikler
                            .slice(0, 3)
                            .map((ic) => ic.urunler?.ad ?? '')
                            .filter(Boolean)
                            .join(', ')}
                          {icerikler.length > 3 && ` +${icerikler.length - 3} daha`}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-gray-900">
                      {toplamFiyat > 0 ? formatPara(toplamFiyat) : '-'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
