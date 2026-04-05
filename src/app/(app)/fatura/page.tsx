import Link from 'next/link'
import { getFaturalar } from '@/actions/fatura.actions'
import { Button } from '@/components/ui/button'
import { Plus, FileText, Pencil } from 'lucide-react'
import { formatTarih, formatPara } from '@/lib/utils'
import type { FaturaDurumu } from '@/types/database.types'

const DURUM_ETIKET: Record<FaturaDurumu, string> = {
  bekliyor: 'Bekliyor',
  kesildi: 'Kesildi',
  iptal: 'İptal',
}

const DURUM_RENK: Record<FaturaDurumu, string> = {
  bekliyor: 'bg-yellow-100 text-yellow-800',
  kesildi: 'bg-green-100 text-green-800',
  iptal: 'bg-red-100 text-red-800',
}

const DURUM_FILTRE: { value: FaturaDurumu; label: string }[] = [
  { value: 'bekliyor', label: 'Bekliyor' },
  { value: 'kesildi', label: 'Kesildi' },
  { value: 'iptal', label: 'İptal' },
]

export default async function FaturaPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string }>
}) {
  const { durum } = await searchParams
  const faturalar = await getFaturalar(durum).catch(() => [])

  const genelToplam = faturalar.reduce((sum, f) => sum + (f.genel_toplam ?? 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Faturalar</h1>
          <p className="text-sm text-gray-500 mt-1">
            {faturalar.length} fatura · Toplam: {formatPara(genelToplam)}
          </p>
        </div>
        <Button asChild>
          <Link href="/fatura/yeni">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Fatura
          </Link>
        </Button>
      </div>

      {/* Durum Filtreleri */}
      <div className="flex flex-wrap gap-2">
        <Link
          href="/fatura"
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            !durum
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          Tümü
        </Link>
        {DURUM_FILTRE.map((d) => (
          <Link
            key={d.value}
            href={`/fatura?durum=${d.value}`}
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              durum === d.value
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {d.label}
          </Link>
        ))}
      </div>

      {/* Tablo */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50">
              <th className="text-left px-4 py-3 font-medium text-gray-600">Fatura No</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Okul</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Fatura Tarihi</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Vade</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">Tutar</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Tahsilat</th>
              <th className="px-4 py-3 w-10" />
            </tr>
          </thead>
          <tbody>
            {faturalar.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  Fatura bulunamadı
                </td>
              </tr>
            ) : (
              faturalar.map((fatura) => {
                const okul = fatura.okullar as unknown as { ad: string; sehir: string | null } | null
                const fatDurum = fatura.durum as FaturaDurumu
                const tahsilatlar = (fatura.tahsilatlar as unknown as { tutar: number; durum: string }[] | null) ?? []
                const tahsilatToplam = tahsilatlar.reduce((sum, t) => sum + t.tutar, 0)
                const bugun = new Date().toISOString().split('T')[0]
                const vadesiGecti = fatura.vade_tarihi && fatura.vade_tarihi < bugun && fatDurum === 'kesildi'

                return (
                  <tr
                    key={fatura.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/tahsilat?fatura_id=${fatura.id}`}
                        className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        {fatura.fatura_no}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <div>{okul?.ad ?? '-'}</div>
                      {okul?.sehir && <div className="text-xs text-gray-400">{okul.sehir}</div>}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{formatTarih(fatura.fatura_tarihi)}</td>
                    <td className={`px-4 py-3 text-sm ${vadesiGecti ? 'text-red-600 font-medium' : 'text-gray-700'}`}>
                      {fatura.vade_tarihi ? formatTarih(fatura.vade_tarihi) : '-'}
                      {vadesiGecti && <div className="text-xs">Vadesi Geçti!</div>}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">
                      {formatPara(fatura.genel_toplam)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${DURUM_RENK[fatDurum]}`}>
                        {DURUM_ETIKET[fatDurum]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 text-xs">
                      {tahsilatToplam > 0 ? (
                        <span className={tahsilatToplam >= fatura.genel_toplam ? 'text-green-600 font-medium' : 'text-amber-600'}>
                          {formatPara(tahsilatToplam)}
                        </span>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Link href={`/fatura/${fatura.id}/duzenle`} className="text-gray-400 hover:text-blue-600">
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
