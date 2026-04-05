import { getEslesmeyiBekleyenler } from '@/actions/depo.actions'
import { getTalepler } from '@/actions/talep.actions'
import { EslesmeFormu } from './_components/eslesme-formu'
import { ArrowLeft, GitMerge } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default async function EslesmePage() {
  const [bekleyenler, bekleyenTalepler] = await Promise.all([
    getEslesmeyiBekleyenler().catch(() => []),
    getTalepler('urun_bekleniyor').catch(() => []),
  ])

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/depo">
            <ArrowLeft className="h-4 w-4 mr-1" /> Depo
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Stok Eşleştirme</h1>
        <p className="text-sm text-gray-500 mt-1">
          Depoya gelen ürünleri bekleyen taleplere eşleştirin
        </p>
      </div>

      {bekleyenler.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm px-6 py-12 text-center">
          <GitMerge className="h-8 w-8 mx-auto mb-2 text-gray-300" />
          <p className="text-gray-500 text-sm">Eşleştirme bekleyen stok hareketi yok</p>
          <p className="text-gray-400 text-xs mt-1">
            Ürün girişi yapıldığında burada görünür
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bekleyenler.map((hareket) => {
            const urun = hareket.urunler as unknown as {
              id: string
              ad: string
              urun_kodu: string
              barkod: string | null
              yayinevleri: { ad: string } | null
            } | null

            // Bu ürünü bekleyen talepler
            const ilgiliTalepler = bekleyenTalepler.filter((t) =>
              (t.talep_kalemleri as unknown as { urun_id: string | null }[])?.some(
                (k) => k.urun_id === urun?.id
              )
            )

            return (
              <div key={hareket.id} className="rounded-lg border border-gray-200 bg-white shadow-sm p-5">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="font-semibold text-gray-900">{urun?.ad ?? 'Bilinmeyen Ürün'}</div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {urun?.urun_kodu}
                      {urun?.barkod ? ` · Barkod: ${urun.barkod}` : ''}
                      {urun?.yayinevleri ? ` · ${urun.yayinevleri.ad}` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-gray-900">{hareket.adet} adet</div>
                    <div className="text-xs text-gray-400">
                      {new Date(hareket.created_at).toLocaleDateString('tr-TR')}
                    </div>
                  </div>
                </div>

                {ilgiliTalepler.length === 0 ? (
                  <p className="text-sm text-amber-600 bg-amber-50 rounded px-3 py-2">
                    Bu ürün için bekleyen talep bulunamadı
                  </p>
                ) : (
                  <EslesmeFormu
                    hareketId={hareket.id}
                    mevcutAdet={hareket.adet}
                    urunId={urun?.id ?? ''}
                    talepler={ilgiliTalepler}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
