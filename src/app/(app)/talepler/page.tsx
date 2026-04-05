import Link from 'next/link'
import { getTalepler } from '@/actions/talep.actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Plus, ClipboardList } from 'lucide-react'
import { formatTarih, TALEP_DURUM_ETIKET, TALEP_DURUM_RENK } from '@/lib/utils'
import type { TalepDurumu } from '@/types/database.types'

const AKTIF_DURUMLAR: { value: TalepDurumu; label: string }[] = [
  { value: 'talep_alindi', label: 'Talep Alındı' },
  { value: 'siparis_acildi', label: 'Sipariş Açıldı' },
  { value: 'urun_bekleniyor', label: 'Ürün Bekleniyor' },
  { value: 'urun_geldi', label: 'Ürün Geldi' },
  { value: 'okul_icin_ayrildi', label: 'Okul İçin Ayrıldı' },
  { value: 'kargoya_verildi', label: 'Kargoya Verildi' },
  { value: 'teslim_edildi', label: 'Teslim Edildi' },
  { value: 'faturalanmadi', label: 'Faturalanmadı' },
  { value: 'fatura_kesildi', label: 'Fatura Kesildi' },
  { value: 'tahsilat_bekleniyor', label: 'Tahsilat Bekleniyor' },
  { value: 'tahsil_edildi', label: 'Tahsil Edildi' },
  { value: 'kapandi', label: 'Kapandı' },
]

export default async function TaleplerPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string; okul_id?: string }>
}) {
  const { durum, okul_id } = await searchParams

  const talepler = await getTalepler(
    durum as TalepDurumu | undefined,
    okul_id
  ).catch(() => [])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Talepler</h1>
          <p className="text-sm text-gray-500 mt-1">{talepler.length} talep</p>
        </div>
        <Button asChild>
          <Link href="/talepler/yeni">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Talep Al
          </Link>
        </Button>
      </div>

      {/* Durum Filtreleri */}
      <div className="flex flex-wrap gap-2">
        <Link
          href="/talepler"
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            !durum
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          Tümü
        </Link>
        {AKTIF_DURUMLAR.map((d) => (
          <Link
            key={d.value}
            href={`/talepler?durum=${d.value}${okul_id ? `&okul_id=${okul_id}` : ''}`}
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
              <th className="text-left px-4 py-3 font-medium text-gray-600">Talep No</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Okul</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Tarih</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Kalemler</th>
            </tr>
          </thead>
          <tbody>
            {talepler.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-gray-400">
                  <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  Talep bulunamadı
                </td>
              </tr>
            ) : (
              talepler.map((talep) => {
                const okul = talep.okullar as unknown as { ad: string; sehir: string | null } | null
                const kalemSayisi = Array.isArray(talep.talep_kalemleri)
                  ? talep.talep_kalemleri.length
                  : 0
                return (
                  <tr
                    key={talep.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/talepler/${talep.id}`}
                        className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        {talep.talep_no}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <div>{okul?.ad ?? '-'}</div>
                      {okul?.sehir && (
                        <div className="text-xs text-gray-400">{okul.sehir}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {formatTarih(talep.talep_tarihi)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          TALEP_DURUM_RENK[talep.durum as TalepDurumu]
                        }`}
                      >
                        {TALEP_DURUM_ETIKET[talep.durum as TalepDurumu]}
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
    </div>
  )
}
