import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatPara, formatTarih, TALEP_DURUM_ETIKET, TALEP_DURUM_RENK } from '@/lib/utils'
import {
  AlertTriangle,
  Package,
  Truck,
  FileText,
  Banknote,
  ClipboardList,
  ArrowRight,
} from 'lucide-react'

export default async function DashboardPage() {
  const supabase = await createClient()

  const [
    { data: bekleyenTalepler },
    { data: kritikStok },
    { data: eslesmeBekleyen },
    { data: kargoBekleyen },
    { data: faturasizSevkiyat },
    { data: tahsilatBekleyen },
  ] = await Promise.all([
    supabase
      .from('talepler')
      .select('id, talep_no, talep_tarihi, okullar(ad)')
      .eq('durum', 'talep_alindi')
      .order('talep_tarihi', { ascending: true })
      .limit(5),
    supabase
      .from('v_kritik_stok')
      .select('*')
      .limit(5),
    supabase
      .from('stok_hareketleri')
      .select('id, created_at, adet, urunler(ad)')
      .eq('hareket_tipi', 'giris')
      .gt('adet', 0)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('talepler')
      .select('id, talep_no, okullar(ad)')
      .eq('durum', 'okul_icin_ayrildi')
      .limit(5),
    supabase
      .from('talepler')
      .select('id, talep_no, okullar(ad)')
      .in('durum', ['teslim_edildi', 'faturalanmadi'])
      .order('updated_at', { ascending: true })
      .limit(5),
    supabase
      .from('faturalar')
      .select('id, fatura_no, genel_toplam, vade_tarihi, okullar(ad)')
      .eq('durum', 'kesildi')
      .order('vade_tarihi', { ascending: true })
      .limit(5),
  ])

  const bugun = new Date().toISOString().split('T')[0]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500">{new Date().toLocaleDateString('tr-TR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Bekleyen İş Sayaçları */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <SayacKart
          href="/talepler?durum=talep_alindi"
          sayi={bekleyenTalepler?.length ?? 0}
          etiket="Bekleyen Talep"
          icon={<ClipboardList className="h-5 w-5" />}
          renk="yellow"
        />
        <SayacKart
          href="/depo/eslesme"
          sayi={eslesmeBekleyen?.length ?? 0}
          etiket="Eşleşme Bekleyen"
          icon={<Package className="h-5 w-5" />}
          renk="orange"
        />
        <SayacKart
          href="/sevkiyat/yeni"
          sayi={kargoBekleyen?.length ?? 0}
          etiket="Kargo Bekleyen"
          icon={<Truck className="h-5 w-5" />}
          renk="blue"
        />
        <SayacKart
          href="/fatura"
          sayi={faturasizSevkiyat?.length ?? 0}
          etiket="Faturalanmamış"
          icon={<FileText className="h-5 w-5" />}
          renk="purple"
        />
        <SayacKart
          href="/tahsilat"
          sayi={tahsilatBekleyen?.length ?? 0}
          etiket="Tahsilat Bekleyen"
          icon={<Banknote className="h-5 w-5" />}
          renk="red"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bekleyen Talepler */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Yayınevine Geçilmeyi Bekleyen Talepler</CardTitle>
            <Link href="/talepler?durum=talep_alindi" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              Tümü <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {!bekleyenTalepler?.length ? (
              <p className="text-sm text-gray-400 text-center py-4">Bekleyen talep yok</p>
            ) : (
              <div className="space-y-2">
                {bekleyenTalepler.map((t) => (
                  <Link key={t.id} href={`/talepler/${t.id}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 group">
                    <div>
                      <span className="text-sm font-medium text-gray-900 group-hover:text-blue-600">{t.talep_no}</span>
                      <span className="text-xs text-gray-500 ml-2">{(t.okullar as unknown as { ad: string })?.ad}</span>
                    </div>
                    <span className="text-xs text-gray-400">{formatTarih(t.talep_tarihi)}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Kritik Stok */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Kritik Stok Uyarısı
            </CardTitle>
            <Link href="/depo" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              Depo <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {!kritikStok?.length ? (
              <p className="text-sm text-gray-400 text-center py-4">Kritik stok yok</p>
            ) : (
              <div className="space-y-2">
                {kritikStok.map((s) => (
                  <div key={s.urun_id} className="flex items-center justify-between p-2 rounded-lg bg-amber-50">
                    <div>
                      <span className="text-sm font-medium text-gray-900">{s.ad}</span>
                      <span className="text-xs text-gray-500 ml-2">{s.yayinevi}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold text-amber-600">{s.mevcut_stok}</span>
                      <span className="text-xs text-gray-400">/{s.kritik_stok}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Kargoya Hazır + Faturalanmamış */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Kargoya Hazır / Faturalanmamış</CardTitle>
            <Link href="/sevkiyat/yeni" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              Yeni Sevkiyat <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {!kargoBekleyen?.length && !faturasizSevkiyat?.length ? (
              <p className="text-sm text-gray-400 text-center py-4">Bekleyen yok</p>
            ) : (
              <div className="space-y-2">
                {kargoBekleyen?.map((t) => (
                  <Link key={t.id} href={`/talepler/${t.id}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50">
                    <span className="text-sm font-medium text-gray-900">{t.talep_no}</span>
                    <span className="text-sm text-gray-500">{(t.okullar as unknown as { ad: string })?.ad}</span>
                  </Link>
                ))}
                {faturasizSevkiyat?.map((t) => (
                  <Link key={t.id} href={`/talepler/${t.id}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-purple-50">
                    <div>
                      <span className="text-sm font-medium text-gray-900">{t.talep_no}</span>
                      <span className="text-xs text-purple-600 ml-2">Fatura Bekliyor</span>
                    </div>
                    <span className="text-sm text-gray-500">{(t.okullar as unknown as { ad: string })?.ad}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tahsilat Bekleyen */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Tahsilat Bekleyen Faturalar</CardTitle>
            <Link href="/tahsilat" className="text-xs text-blue-600 hover:underline flex items-center gap-1">
              Tümü <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {!tahsilatBekleyen?.length ? (
              <p className="text-sm text-gray-400 text-center py-4">Bekleyen tahsilat yok</p>
            ) : (
              <div className="space-y-2">
                {tahsilatBekleyen.map((f) => (
                  <div key={f.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50">
                    <div>
                      <span className="text-sm font-medium text-gray-900">{f.fatura_no}</span>
                      <span className="text-xs text-gray-500 ml-2">{(f.okullar as unknown as { ad: string })?.ad}</span>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-gray-900">{formatPara(f.genel_toplam)}</div>
                      {f.vade_tarihi && (
                        <div className={`text-xs ${f.vade_tarihi < bugun ? 'text-red-600 font-medium' : 'text-gray-400'}`}>
                          {f.vade_tarihi < bugun ? 'Vadesi Geçti!' : formatTarih(f.vade_tarihi)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Hızlı İşlemler */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hızlı İşlemler</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Link href="/talepler/yeni" className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
              <ClipboardList className="h-4 w-4" />
              Yeni Talep Al
            </Link>
            <Link href="/depo/giris" className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700">
              <Package className="h-4 w-4" />
              Ürün Girişi (Barkod)
            </Link>
            <Link href="/sevkiyat/yeni" className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700">
              <Truck className="h-4 w-4" />
              Sevkiyat Oluştur
            </Link>
            <Link href="/agent" className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800">
              🤖 AI Agent&apos;a Sor
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function SayacKart({
  href,
  sayi,
  etiket,
  icon,
  renk,
}: {
  href: string
  sayi: number
  etiket: string
  icon: React.ReactNode
  renk: string
}) {
  const renkler: Record<string, string> = {
    yellow: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    orange: 'bg-orange-50 text-orange-700 border-orange-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
    red: 'bg-red-50 text-red-700 border-red-200',
  }

  return (
    <Link href={href}>
      <div className={`rounded-lg border p-4 cursor-pointer hover:opacity-80 transition-opacity ${renkler[renk]}`}>
        <div className="flex items-center gap-2 mb-1 opacity-70">{icon}</div>
        <div className="text-2xl font-bold">{sayi}</div>
        <div className="text-xs font-medium mt-0.5">{etiket}</div>
      </div>
    </Link>
  )
}
