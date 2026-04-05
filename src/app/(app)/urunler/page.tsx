import Link from 'next/link'
import { getUrunler, getYayinevleri } from '@/actions/urun.actions'
import { getTedarikciler } from '@/actions/tedarikci.actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Plus, Upload, Package, Pencil } from 'lucide-react'
import { formatPara, SEVIYE_LISTESI } from '@/lib/utils'
import UrunFiltre from './_components/urun-filtre'
import type { Database } from '@/types/database.types'

type UrunRow = Database['public']['Tables']['urunler']['Row']
type YayineviRow = Database['public']['Tables']['yayinevleri']['Row']
type UrunWithYayinevi = UrunRow & { yayinevleri: Pick<YayineviRow, 'ad' | 'kod'> | null }

type TedarikciRow = Database['public']['Tables']['tedarikciler']['Row']

export default async function UrunlerPage({
  searchParams,
}: {
  searchParams: Promise<{ yayinevi?: string; seviye?: string; tedarikci?: string }>
}) {
  const { yayinevi, seviye, tedarikci } = await searchParams

  let urunler: UrunWithYayinevi[] = []
  let yayinevleri: YayineviRow[] = []
  let tedarikciler: TedarikciRow[] = []
  let hata: string | null = null

  try {
    const [urunlerRaw, yayinevleriRaw, tedarikcilerRaw] = await Promise.all([
      getUrunler(yayinevi || undefined, seviye || undefined, tedarikci || undefined),
      getYayinevleri(),
      getTedarikciler(),
    ])
    urunler = urunlerRaw as unknown as UrunWithYayinevi[]
    yayinevleri = yayinevleriRaw as unknown as YayineviRow[]
    tedarikciler = tedarikcilerRaw as unknown as TedarikciRow[]
  } catch (err) {
    hata = err instanceof Error ? err.message : 'Ürünler yüklenirken hata oluştu.'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ürünler</h1>
          <p className="text-sm text-gray-500 mt-1">{urunler.length} ürün listeleniyor</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/urunler/import">
              <Upload className="h-4 w-4 mr-2" />
              Excel Import
            </Link>
          </Button>
          <Button asChild>
            <Link href="/urunler/yeni">
              <Plus className="h-4 w-4 mr-2" />
              Yeni Ürün
            </Link>
          </Button>
        </div>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {hata}
        </div>
      )}

      {/* Filtreler */}
      <UrunFiltre
        yayinevleri={yayinevleri}
        tedarikciler={tedarikciler}
        seviyeListesi={SEVIYE_LISTESI}
        seciliYayinevi={yayinevi ?? ''}
        seciliSeviye={seviye ?? ''}
        seciliTedarikci={tedarikci ?? ''}
      />

      {/* Ürün Tablosu */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 font-medium text-gray-600">Ürün Kodu</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Ad</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Yayınevi</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Seviye</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Ders</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">Liste Fiyatı</th>
              <th className="px-4 py-3 w-16" />
            </tr>
          </thead>
          <tbody>
            {urunler.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                  <Package className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  {yayinevi || seviye ? 'Bu filtreye uyan ürün bulunamadı' : 'Henüz ürün kaydı yok'}
                </td>
              </tr>
            ) : (
              urunler.map((urun) => {
                const yayineviAd = (urun.yayinevleri as unknown as { ad: string; kod: string } | null)?.ad
                return (
                  <tr
                    key={urun.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/urunler/${urun.id}`}
                        className="font-mono text-xs text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        {urun.urun_kodu}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/urunler/${urun.id}`}
                        className="font-medium text-gray-900 hover:text-blue-600"
                      >
                        {urun.ad}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {yayineviAd ?? '-'}
                    </td>
                    <td className="px-4 py-3">
                      {urun.seviye ? (
                        <Badge variant="secondary">{urun.seviye}</Badge>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{urun.ders ?? '-'}</td>
                    <td className="px-4 py-3 text-right font-medium text-gray-900">
                      {formatPara(urun.liste_fiyati)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Link href={`/urunler/${urun.id}/duzenle`} className="text-gray-400 hover:text-blue-600">
                        <Pencil className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
