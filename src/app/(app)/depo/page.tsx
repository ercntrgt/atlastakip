import { getStokAnlik } from '@/actions/depo.actions'
import { formatSayi } from '@/lib/utils'
import { Warehouse, ArrowDownToLine, GitMerge, AlertTriangle, Wrench } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function DepoPage({
  searchParams,
}: {
  searchParams: Promise<{ arama?: string }>
}) {
  const { arama } = await searchParams
  const stoklar = await getStokAnlik(arama).catch(() => [])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Depo</h1>
          <p className="text-sm text-gray-500 mt-1">{stoklar.length} ürün</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/depo/duzeltme">
              <Wrench className="h-4 w-4 mr-2" />
              Stok Düzeltme
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/depo/eslesme">
              <GitMerge className="h-4 w-4 mr-2" />
              Eşleştirme
            </Link>
          </Button>
          <Button asChild>
            <Link href="/depo/giris">
              <ArrowDownToLine className="h-4 w-4 mr-2" />
              Ürün Girişi
            </Link>
          </Button>
        </div>
      </div>

      {/* Arama */}
      <form method="GET">
        <input
          name="arama"
          defaultValue={arama}
          placeholder="Ürün adı, kodu veya barkod ara..."
          className="w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </form>

      {/* Stok Tablosu */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 font-medium text-gray-600">Ürün</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Yayınevi</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Seviye</th>
              <th className="text-center px-4 py-3 font-medium text-gray-600">Mevcut</th>
              <th className="text-center px-4 py-3 font-medium text-gray-600">Ayrılmış</th>
              <th className="text-center px-4 py-3 font-medium text-gray-600">Serbest</th>
              <th className="text-center px-4 py-3 font-medium text-gray-600">Kritik</th>
            </tr>
          </thead>
          <tbody>
            {stoklar.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                  <Warehouse className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  {arama ? 'Sonuç bulunamadı' : 'Stok kaydı yok'}
                </td>
              </tr>
            ) : (
              stoklar.map((s) => {
                const kritik = s.mevcut_stok <= s.kritik_stok
                return (
                  <tr
                    key={s.urun_id}
                    className={`border-b border-gray-100 last:border-0 ${kritik ? 'bg-amber-50' : 'hover:bg-gray-50'} transition-colors`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {kritik && <AlertTriangle className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />}
                        <div>
                          <div className="font-medium text-gray-900">{s.ad}</div>
                          <div className="text-xs text-gray-400">{s.urun_kodu}{s.barkod ? ` · ${s.barkod}` : ''}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{s.yayinevi}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{s.seviye ?? '-'}</td>
                    <td className="px-4 py-3 text-center font-semibold text-gray-900">{formatSayi(s.mevcut_stok)}</td>
                    <td className="px-4 py-3 text-center text-purple-700">{formatSayi(s.ayrilmis_stok)}</td>
                    <td className={`px-4 py-3 text-center font-medium ${s.serbest_stok > 0 ? 'text-green-700' : 'text-red-600'}`}>
                      {formatSayi(s.serbest_stok)}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-400">{formatSayi(s.kritik_stok)}</td>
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
