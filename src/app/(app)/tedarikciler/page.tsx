import Link from 'next/link'
import { getTedarikciler } from '@/actions/tedarikci.actions'
import { Button } from '@/components/ui/button'
import { Plus, Pencil, Truck } from 'lucide-react'

export default async function TedarikcilerPage() {
  const tedarikciler = await getTedarikciler().catch(() => [])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tedarikçiler</h1>
          <p className="text-sm text-gray-500 mt-1">{tedarikciler.length} tedarikçi</p>
        </div>
        <Button asChild>
          <Link href="/tedarikciler/yeni">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Tedarikçi
          </Link>
        </Button>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 font-medium text-gray-600">Tedarikçi</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Kod</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Yetkili</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">İletişim</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600 w-16"></th>
            </tr>
          </thead>
          <tbody>
            {tedarikciler.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                  <Truck className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  Tedarikçi bulunamadı
                </td>
              </tr>
            ) : (
              tedarikciler.map((t) => (
                <tr key={t.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <Link href={`/tedarikciler/${t.id}`} className="font-medium text-gray-900 hover:text-blue-600">
                      {t.ad}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{t.kod}</td>
                  <td className="px-4 py-3 text-gray-700">{t.yetkili_ad ?? '-'}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {t.yetkili_tel && <div>{t.yetkili_tel}</div>}
                    {t.yetkili_email && <div>{t.yetkili_email}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      t.aktif ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {t.aktif ? 'Aktif' : 'Pasif'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/tedarikciler/${t.id}/duzenle`} className="text-gray-400 hover:text-blue-600">
                      <Pencil className="h-4 w-4" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
