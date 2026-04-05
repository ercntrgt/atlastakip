import { getIslemLoglari, type LogKaydi } from '@/actions/log.actions'
import { Card, CardContent } from '@/components/ui/card'
import { formatTarih } from '@/lib/utils'
import Link from 'next/link'
import { format } from 'date-fns'
import { tr } from 'date-fns/locale'
import { ClipboardList, ShoppingCart, Truck, FileText, Banknote, Package } from 'lucide-react'

const TUR_AYAR: Record<string, { renk: string; bg: string; icon: React.ElementType }> = {
  'Talep':    { renk: 'text-yellow-800', bg: 'bg-yellow-100', icon: ClipboardList },
  'Sipariş':  { renk: 'text-blue-800',   bg: 'bg-blue-100',   icon: ShoppingCart },
  'Sevkiyat': { renk: 'text-indigo-800', bg: 'bg-indigo-100', icon: Truck },
  'Fatura':   { renk: 'text-green-800',  bg: 'bg-green-100',  icon: FileText },
  'Tahsilat': { renk: 'text-teal-800',   bg: 'bg-teal-100',   icon: Banknote },
  'Stok':     { renk: 'text-gray-700',   bg: 'bg-gray-100',   icon: Package },
}

export default async function LogPage({
  searchParams,
}: {
  searchParams: Promise<{ tur?: string }>
}) {
  const { tur } = await searchParams
  const loglar = await getIslemLoglari(200).catch(() => [])
  const filtrelenmis = tur ? loglar.filter((l) => l.tur === tur) : loglar

  const turler = ['Talep', 'Sipariş', 'Sevkiyat', 'Fatura', 'Tahsilat', 'Stok']

  // Gün bazında grupla
  const gunGruplari = new Map<string, LogKaydi[]>()
  for (const log of filtrelenmis) {
    const gun = log.tarih.substring(0, 10)
    if (!gunGruplari.has(gun)) gunGruplari.set(gun, [])
    gunGruplari.get(gun)!.push(log)
  }

  const gunler = [...gunGruplari.keys()].sort((a, b) => b.localeCompare(a))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">İşlem Logu</h1>
        <p className="text-sm text-gray-500 mt-1">Son {loglar.length} işlem</p>
      </div>

      {/* Filtreler */}
      <div className="flex flex-wrap gap-2">
        <Link
          href="/log"
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            !tur ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          Tümü
        </Link>
        {turler.map((t) => {
          const ayar = TUR_AYAR[t]
          return (
            <Link
              key={t}
              href={`/log?tur=${encodeURIComponent(t)}`}
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                tur === t ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {t}
            </Link>
          )
        })}
      </div>

      {/* Log Listesi */}
      {gunler.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-400">
            Kayıt bulunamadı
          </CardContent>
        </Card>
      ) : (
        gunler.map((gun) => {
          const kayitlar = gunGruplari.get(gun)!
          const gunEtiket = format(new Date(gun), 'dd MMMM yyyy, EEEE', { locale: tr })
          return (
            <div key={gun}>
              <div className="sticky top-0 z-10 py-2 mb-2">
                <span className="inline-block bg-gray-100 text-gray-600 text-xs font-semibold px-3 py-1 rounded-full border border-gray-200">
                  {gunEtiket} · {kayitlar.length} işlem
                </span>
              </div>
              <Card>
                <CardContent className="p-0">
                  <div className="divide-y divide-gray-100">
                    {kayitlar.map((log) => {
                      const ayar = TUR_AYAR[log.tur] ?? { renk: 'text-gray-700', bg: 'bg-gray-100', icon: Package }
                      const Icon = ayar.icon
                      const saat = format(new Date(log.tarih), 'HH:mm')
                      const icerik = (
                        <div className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors">
                          <div className={`mt-0.5 p-1.5 rounded-lg flex-shrink-0 ${ayar.bg}`}>
                            <Icon className={`h-3.5 w-3.5 ${ayar.renk}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${ayar.bg} ${ayar.renk}`}>
                                {log.tur}
                              </span>
                              <span className="text-sm font-medium text-gray-900">{log.baslik}</span>
                              {log.kullanici && (
                                <span className="text-xs text-gray-400">· {log.kullanici}</span>
                              )}
                            </div>
                            {log.detay && (
                              <p className="text-xs text-gray-500 mt-0.5 truncate">{log.detay}</p>
                            )}
                          </div>
                          <span className="text-xs text-gray-400 flex-shrink-0">{saat}</span>
                        </div>
                      )

                      return log.ilgili_url ? (
                        <Link key={log.id} href={log.ilgili_url} className="block">
                          {icerik}
                        </Link>
                      ) : (
                        <div key={log.id}>{icerik}</div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>
          )
        })
      )}
    </div>
  )
}
