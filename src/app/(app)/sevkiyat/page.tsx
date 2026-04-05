import Link from 'next/link'
import { getSevkiyatlar } from '@/actions/sevkiyat.actions'
import { Button } from '@/components/ui/button'
import { Plus, Truck } from 'lucide-react'
import { formatTarih } from '@/lib/utils'
import type { SevkiyatDurumu } from '@/types/database.types'

const DURUM_ETIKET: Record<SevkiyatDurumu, string> = {
  hazirlaniyor: 'Hazırlanıyor',
  kargoya_verildi: 'Kargoya Verildi',
  teslim_edildi: 'Teslim Edildi',
  iade: 'İade',
}

const DURUM_RENK: Record<SevkiyatDurumu, string> = {
  hazirlaniyor: 'bg-yellow-100 text-yellow-800',
  kargoya_verildi: 'bg-blue-100 text-blue-800',
  teslim_edildi: 'bg-green-100 text-green-800',
  iade: 'bg-red-100 text-red-800',
}

const DURUM_FILTRE: { value: SevkiyatDurumu; label: string }[] = [
  { value: 'hazirlaniyor', label: 'Hazırlanıyor' },
  { value: 'kargoya_verildi', label: 'Kargoya Verildi' },
  { value: 'teslim_edildi', label: 'Teslim Edildi' },
  { value: 'iade', label: 'İade' },
]

export default async function SevkiyatPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string }>
}) {
  const { durum } = await searchParams
  const sevkiyatlar = await getSevkiyatlar(durum).catch(() => [])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sevkiyatlar</h1>
          <p className="text-sm text-gray-500 mt-1">{sevkiyatlar.length} sevkiyat</p>
        </div>
        <Button asChild>
          <Link href="/sevkiyat/yeni">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Sevkiyat
          </Link>
        </Button>
      </div>

      {/* Durum Filtreleri */}
      <div className="flex flex-wrap gap-2">
        <Link
          href="/sevkiyat"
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
            href={`/sevkiyat?durum=${d.value}`}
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
              <th className="text-left px-4 py-3 font-medium text-gray-600">Sevkiyat No</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Okul</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Sevk Tarihi</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Kargo</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Takip No</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
            </tr>
          </thead>
          <tbody>
            {sevkiyatlar.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                  <Truck className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  Sevkiyat bulunamadı
                </td>
              </tr>
            ) : (
              sevkiyatlar.map((sev) => {
                const okul = sev.okullar as unknown as { ad: string; sehir: string | null } | null
                const sevDurum = sev.durum as SevkiyatDurumu
                return (
                  <tr
                    key={sev.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/sevkiyat/${sev.id}`}
                        className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        {sev.sevkiyat_no}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <div>{okul?.ad ?? '-'}</div>
                      {okul?.sehir && <div className="text-xs text-gray-400">{okul.sehir}</div>}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{formatTarih(sev.sevk_tarihi)}</td>
                    <td className="px-4 py-3 text-gray-700 capitalize">{sev.kargo_firmasi ?? '-'}</td>
                    <td className="px-4 py-3 text-gray-600 font-mono text-xs">{sev.takip_kodu ?? '-'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${DURUM_RENK[sevDurum]}`}
                      >
                        {DURUM_ETIKET[sevDurum]}
                      </span>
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
