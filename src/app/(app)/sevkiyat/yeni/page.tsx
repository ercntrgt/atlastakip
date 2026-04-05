import { getTalepler } from '@/actions/talep.actions'
import { getOkullar } from '@/actions/okul.actions'
import { SevkiyatFormu } from './_components/sevkiyat-formu'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default async function YeniSevkiyatPage({
  searchParams,
}: {
  searchParams: Promise<{ talep_id?: string; okul_id?: string; mod?: string }>
}) {
  const { talep_id, okul_id, mod } = await searchParams

  // Kargoya hazır (okul için ayrılmış) talepler
  const hazirTalepler = await getTalepler('okul_icin_ayrildi').catch(() => [])
  const okullar = await getOkullar().catch(() => [])

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/sevkiyat">
            <ArrowLeft className="h-4 w-4 mr-1" /> Sevkiyatlar
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Yeni Sevkiyat</h1>
        <p className="text-sm text-gray-500 mt-1">
          Talep bazlı veya direkt ürün seçerek sevkiyat oluşturun
        </p>
      </div>

      <SevkiyatFormu
        hazirTalepler={hazirTalepler}
        okullar={okullar}
        onCikanTalepId={talep_id}
        onCikanOkulId={okul_id}
        baslangicMod={mod === 'direkt' ? 'direkt' : undefined}
      />
    </div>
  )
}
