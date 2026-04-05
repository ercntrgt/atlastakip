import { getTahsilatBekleyenFaturalar, addTahsilat, addDirektTahsilat } from '@/actions/fatura.actions'
import { getOkullar } from '@/actions/okul.actions'
import { formatTarih, formatPara } from '@/lib/utils'
import { Banknote } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default async function TahsilatPage() {
  const [faturalar, okullar] = await Promise.all([
    getTahsilatBekleyenFaturalar().catch(() => []),
    getOkullar().catch(() => []),
  ])
  const bugun = new Date().toISOString().split('T')[0]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Tahsilat</h1>
        <p className="text-sm text-gray-500 mt-1">{faturalar.length} fatura tahsilat bekliyor</p>
      </div>

      {/* Direkt Tahsilat (Faturasız) */}
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-5">
        <h2 className="text-sm font-semibold text-blue-800 mb-3">Faturasız / Avans Tahsilat</h2>
        <form action={async (formData: FormData) => {
          'use server'
          const tutar = parseFloat(formData.get('tutar') as string)
          const okul_id = formData.get('okul_id') as string
          const odeme_yontemi = formData.get('odeme_yontemi') as string
          const tahsilat_tarihi = formData.get('tahsilat_tarihi') as string
          if (!tutar || !okul_id || !odeme_yontemi) return
          await addDirektTahsilat({
            okul_id,
            tahsilat_tarihi,
            tutar,
            odeme_yontemi,
            banka: (formData.get('banka') as string) || undefined,
            aciklama: (formData.get('aciklama') as string) || undefined,
          })
        }}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label className="text-xs font-medium text-blue-700">Okul *</label>
              <select
                name="okul_id"
                required
                className="w-full rounded border border-blue-300 px-2 py-1.5 text-sm bg-white"
              >
                <option value="">Okul seçin</option>
                {okullar.map((o) => (
                  <option key={o.id} value={o.id}>{o.ad}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-blue-700">Tutar (₺) *</label>
              <input
                name="tutar"
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="0.00"
                className="w-full rounded border border-blue-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-blue-700">Yöntem *</label>
              <select
                name="odeme_yontemi"
                className="w-full rounded border border-blue-300 px-2 py-1.5 text-sm bg-white"
              >
                <option value="havale">Havale/EFT</option>
                <option value="nakit">Nakit</option>
                <option value="kredi_karti">Kredi Kartı</option>
                <option value="cek">Çek</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-blue-700">Banka</label>
              <input
                name="banka"
                type="text"
                placeholder="Opsiyonel"
                className="w-full rounded border border-blue-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-blue-700">Tarih</label>
              <input
                name="tahsilat_tarihi"
                type="date"
                defaultValue={bugun}
                className="w-full rounded border border-blue-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label className="text-xs font-medium text-blue-700">Açıklama</label>
              <input
                name="aciklama"
                type="text"
                placeholder="Avans, ön ödeme..."
                className="w-full rounded border border-blue-300 px-2 py-1.5 text-sm"
              />
            </div>
          </div>
          <Button type="submit" size="sm" variant="outline" className="mt-3 border-blue-400 text-blue-700 hover:bg-blue-100">
            <Banknote className="h-4 w-4 mr-1" /> Faturasız Tahsilat Kaydet
          </Button>
        </form>
      </div>

      {/* Fatura bazlı tahsilatlar */}
      {faturalar.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white shadow-sm px-6 py-12 text-center">
          <Banknote className="h-8 w-8 mx-auto mb-2 text-gray-300" />
          <p className="text-gray-500 text-sm">Tahsilat bekleyen fatura yok</p>
        </div>
      ) : (
        <div className="space-y-4">
          {faturalar.map((fatura) => {
            const okul = fatura.okullar as unknown as { ad: string; sehir: string | null } | null
            const tahsilatlar = (fatura.tahsilatlar as unknown as { tutar: number }[] | null) ?? []
            const tahsilatToplam = tahsilatlar.reduce((sum, t) => sum + t.tutar, 0)
            const kalan = fatura.genel_toplam - tahsilatToplam
            const vadesiGecti = fatura.vade_tarihi && fatura.vade_tarihi < bugun

            return (
              <div key={fatura.id} className={`rounded-lg border bg-white shadow-sm overflow-hidden ${vadesiGecti ? 'border-red-200' : 'border-gray-200'}`}>
                <div className={`px-5 py-3 flex items-center justify-between ${vadesiGecti ? 'bg-red-50' : 'bg-gray-50'}`}>
                  <div>
                    <span className="font-semibold text-gray-900">{fatura.fatura_no}</span>
                    <span className="text-gray-500 text-sm ml-3">{okul?.ad}</span>
                    {okul?.sehir && <span className="text-gray-400 text-xs ml-2">{okul.sehir}</span>}
                  </div>
                  <div className="text-right text-sm">
                    <div className="text-gray-500">{formatTarih(fatura.fatura_tarihi)}</div>
                    {fatura.vade_tarihi && (
                      <div className={vadesiGecti ? 'text-red-600 font-medium text-xs' : 'text-gray-400 text-xs'}>
                        Vade: {formatTarih(fatura.vade_tarihi)}{vadesiGecti ? ' — Geçti!' : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-4">
                  <div className="flex items-center gap-6 mb-4 text-sm">
                    <div>
                      <div className="text-xs text-gray-400">Fatura Tutarı</div>
                      <div className="font-semibold text-gray-900">{formatPara(fatura.genel_toplam)}</div>
                    </div>
                    {tahsilatToplam > 0 && (
                      <div>
                        <div className="text-xs text-gray-400">Tahsil Edilen</div>
                        <div className="font-semibold text-green-600">{formatPara(tahsilatToplam)}</div>
                      </div>
                    )}
                    <div>
                      <div className="text-xs text-gray-400">Kalan</div>
                      <div className={`font-bold ${kalan > 0 ? 'text-amber-600' : 'text-green-600'}`}>
                        {formatPara(kalan)}
                      </div>
                    </div>
                  </div>

                  {kalan > 0 && (
                    <form action={async (formData: FormData) => {
                      'use server'
                      const tutar = parseFloat(formData.get('tutar') as string)
                      const odeme_yontemi = formData.get('odeme_yontemi') as string
                      const tahsilat_tarihi = formData.get('tahsilat_tarihi') as string
                      const banka = formData.get('banka') as string
                      const okul_id = formData.get('okul_id') as string

                      if (!tutar || !odeme_yontemi) return

                      await addTahsilat({
                        fatura_id: fatura.id,
                        okul_id,
                        tahsilat_tarihi,
                        tutar,
                        odeme_yontemi,
                        banka: banka || undefined,
                      })
                    }}>
                      <input type="hidden" name="okul_id" value={fatura.okul_id} />
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-gray-600">Tutar (₺)</label>
                          <input
                            name="tutar"
                            type="number"
                            min="0.01"
                            step="0.01"
                            max={kalan}
                            defaultValue={kalan}
                            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-gray-600">Yöntem</label>
                          <select
                            name="odeme_yontemi"
                            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm bg-white"
                          >
                            <option value="havale">Havale/EFT</option>
                            <option value="nakit">Nakit</option>
                            <option value="kredi_karti">Kredi Kartı</option>
                            <option value="cek">Çek</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-gray-600">Banka</label>
                          <input
                            name="banka"
                            type="text"
                            placeholder="Opsiyonel"
                            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-gray-600">Tarih</label>
                          <input
                            name="tahsilat_tarihi"
                            type="date"
                            defaultValue={bugun}
                            className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
                          />
                        </div>
                      </div>
                      <Button type="submit" size="sm" className="mt-3">
                        Tahsilat Kaydet
                      </Button>
                    </form>
                  )}

                  {kalan <= 0 && (
                    <div className="text-sm text-green-600 font-medium">
                      Tahsilat tamamlandı
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
