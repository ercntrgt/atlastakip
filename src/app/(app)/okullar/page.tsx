import Link from 'next/link'
import { getOkullar } from '@/actions/okul.actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Plus, Building2 } from 'lucide-react'
import type { Database } from '@/types/database.types'

type Okul = Database['public']['Tables']['okullar']['Row']

export default async function OkullarPage() {
  let okullar: Okul[] = []
  let hata: string | null = null

  try {
    okullar = (await getOkullar()) as Okul[]
  } catch (err) {
    hata = err instanceof Error ? err.message : 'Okullar yüklenirken hata oluştu.'
  }

  const faturaTipiEtiket: Record<string, string> = {
    'e-fatura': 'E-Fatura',
    'e-arsiv': 'E-Arşiv',
    'kagit': 'Kağıt',
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Okullar</h1>
          <p className="text-sm text-gray-500 mt-1">{okullar.length} okul kayıtlı</p>
        </div>
        <Button asChild>
          <Link href="/okullar/yeni">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Okul
          </Link>
        </Button>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {hata}
        </div>
      )}

      <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 font-medium text-gray-600">Okul Adı</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Şehir / İlçe</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Yetkili</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Fatura Tipi</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
            </tr>
          </thead>
          <tbody>
            {okullar.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-gray-400">
                  <Building2 className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  Henüz okul kaydı yok
                </td>
              </tr>
            ) : (
              okullar.map((okul) => (
                <tr
                  key={okul.id}
                  className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/okullar/${okul.id}`}
                      className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                    >
                      {okul.ad}
                    </Link>
                    <div className="text-xs text-gray-400">{okul.okul_kodu}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {okul.sehir || '-'}
                    {okul.ilce ? <span className="text-gray-400"> / {okul.ilce}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    <div>{okul.yetkili_ad || '-'}</div>
                    {okul.yetkili_tel && (
                      <div className="text-xs text-gray-400">{okul.yetkili_tel}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary">
                      {faturaTipiEtiket[okul.fatura_tipi ?? ''] ?? okul.fatura_tipi ?? '-'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={okul.aktif ? 'default' : 'outline'}>
                      {okul.aktif ? 'Aktif' : 'Pasif'}
                    </Badge>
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
