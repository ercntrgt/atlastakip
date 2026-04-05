import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getOkul, getOkulTalepler, getOkulSevkiyatlar, getOkulFaturalar, getOkulTahsilatlar, deleteIskontoKurali } from '@/actions/okul.actions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Pencil, Plus, Phone, Mail, MapPin, FileText, Percent, Package, Truck, Receipt, Banknote, BookOpen } from 'lucide-react'
import { formatTarih, formatPara, TALEP_DURUM_ETIKET, TALEP_DURUM_RENK } from '@/lib/utils'
import type { TalepDurumu } from '@/types/database.types'

const SEVKIYAT_DURUM: Record<string, { etiket: string; renk: string }> = {
  hazirlaniyor: { etiket: 'Hazırlanıyor', renk: 'bg-yellow-100 text-yellow-800' },
  kargoya_verildi: { etiket: 'Kargoya Verildi', renk: 'bg-blue-100 text-blue-800' },
  teslim_edildi: { etiket: 'Teslim Edildi', renk: 'bg-green-100 text-green-800' },
  iade: { etiket: 'İade', renk: 'bg-red-100 text-red-800' },
}

const FATURA_DURUM: Record<string, { etiket: string; renk: string }> = {
  bekliyor: { etiket: 'Bekliyor', renk: 'bg-yellow-100 text-yellow-800' },
  kesildi: { etiket: 'Kesildi', renk: 'bg-green-100 text-green-800' },
  iptal: { etiket: 'İptal', renk: 'bg-red-100 text-red-800' },
}

export default async function OkulDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  let okul: Awaited<ReturnType<typeof getOkul>>
  try {
    okul = await getOkul(id)
  } catch {
    notFound()
  }
  if (!okul) notFound()

  const [talepler, sevkiyatlar, faturalar, tahsilatlar] = await Promise.all([
    getOkulTalepler(id),
    getOkulSevkiyatlar(id),
    getOkulFaturalar(id),
    getOkulTahsilatlar(id),
  ])

  const iskontoKurallari = (okul as unknown as { iskonto_kurallari: Array<{
    id: string
    iskonto_oran: number | null
    sabit_fiyat: number | null
    notlar: string | null
    urunler: { ad: string; urun_kodu: string } | null
    yayinevleri: { ad: string; kod: string } | null
  }> }).iskonto_kurallari ?? []

  // Ozet hesapla
  const aktifTalepSayisi = talepler.filter(t => t.durum !== 'kapandi').length
  const bekleyenSevkiyat = sevkiyatlar.filter(s => s.durum !== 'teslim_edildi' && s.durum !== 'iade').length
  const toplamFatura = faturalar.reduce((s, f) => s + (f.genel_toplam || 0), 0)
  const toplamTahsilat = tahsilatlar.reduce((s, t) => s + (t.tutar || 0), 0)
  const bakiye = toplamFatura - toplamTahsilat

  const faturaTipiEtiket: Record<string, string> = {
    'e-fatura': 'E-Fatura',
    'e-arsiv': 'E-Arşiv',
    'kagit': 'Kağıt Fatura',
  }

  return (
    <div className="space-y-6">
      {/* Üst Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/okullar">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{okul.ad}</h1>
            <p className="text-sm text-gray-500">{okul.okul_kodu}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/okullar/${id}/kitap-listesi`}>
              <BookOpen className="h-4 w-4 mr-1" />
              Kitap Listesi
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/okullar/${id}/duzenle`}>
              <Pencil className="h-4 w-4 mr-2" />
              Düzenle
            </Link>
          </Button>
        </div>
      </div>

      {/* Özet Kartları */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-2xl font-bold text-gray-900">{aktifTalepSayisi}</div>
            <div className="text-xs text-gray-500">Aktif Talep</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-2xl font-bold text-gray-900">{bekleyenSevkiyat}</div>
            <div className="text-xs text-gray-500">Bekleyen Sevkiyat</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="text-2xl font-bold text-gray-900">{formatPara(toplamFatura)}</div>
            <div className="text-xs text-gray-500">Toplam Fatura</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className={`text-2xl font-bold ${bakiye > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {formatPara(bakiye)}
            </div>
            <div className="text-xs text-gray-500">Bakiye</div>
          </CardContent>
        </Card>
      </div>

      {/* Okul Bilgileri */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="h-4 w-4 text-gray-400" />
              Konum
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <InfoSatir etiket="Şehir" deger={okul.sehir} />
            <InfoSatir etiket="İlçe" deger={okul.ilce} />
            <InfoSatir etiket="Adres" deger={okul.adres} />
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Durum</span>
              <Badge variant={okul.aktif ? 'default' : 'outline'}>
                {okul.aktif ? 'Aktif' : 'Pasif'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Phone className="h-4 w-4 text-gray-400" />
              İletişim
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <InfoSatir etiket="Yetkili" deger={okul.yetkili_ad} />
            <InfoSatir etiket="Telefon" deger={okul.yetkili_tel} />
            <InfoSatir etiket="WhatsApp" deger={okul.whatsapp_tel} />
            {okul.yetkili_email && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">E-posta</span>
                <a href={`mailto:${okul.yetkili_email}`} className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  {okul.yetkili_email}
                </a>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-gray-400" />
              Fatura Bilgileri
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Fatura Tipi</span>
              <Badge variant="secondary">
                {faturaTipiEtiket[okul.fatura_tipi ?? ''] ?? okul.fatura_tipi ?? '-'}
              </Badge>
            </div>
            <InfoSatir etiket="Vergi No" deger={okul.vergi_no} />
            <InfoSatir etiket="Vergi Dairesi" deger={okul.vergi_dairesi} />
            <InfoSatir etiket="Ödeme Vadesi" deger={okul.odeme_vadesi_gun != null ? `${okul.odeme_vadesi_gun} gün` : null} />
          </CardContent>
        </Card>
      </div>

      {okul.notlar && (
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{okul.notlar}</p>
          </CardContent>
        </Card>
      )}

      {/* Talepler */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4 text-gray-400" />
            Talepler ({talepler.length})
          </CardTitle>
          <Button size="sm" asChild>
            <Link href={`/talepler/yeni?okul_id=${id}`}>
              <Plus className="h-4 w-4 mr-1" />
              Yeni Talep
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {talepler.length === 0 ? (
            <div className="px-6 py-10 text-center text-gray-400 text-sm">
              Bu okul için henüz talep yok
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Talep No</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Tarih</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Ürünler</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600">Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  {talepler.map((talep) => {
                    const kalemler = (talep.talep_kalemleri ?? []) as unknown as Array<{
                      id: string
                      istenen_adet: number
                      birim_fiyat: number | null
                      toplam_tutar: number | null
                      urunler: { ad: string; urun_kodu: string } | null
                      setler: { ad: string; set_kodu: string } | null
                    }>
                    const tutar = kalemler.reduce((s, k) => s + (k.toplam_tutar || (k.birim_fiyat || 0) * k.istenen_adet), 0)
                    const urunOzet = kalemler.slice(0, 2).map(k => `${k.urunler?.ad ?? k.setler?.ad ?? '?'} x${k.istenen_adet}`).join(', ')
                    const fazlasi = kalemler.length > 2 ? ` +${kalemler.length - 2}` : ''

                    return (
                      <tr key={talep.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <Link href={`/talepler/${talep.id}`} className="text-blue-600 hover:underline font-medium">
                            {talep.talep_no}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-gray-500">{formatTarih(talep.talep_tarihi)}</td>
                        <td className="px-4 py-3 text-gray-700 max-w-xs truncate">
                          {urunOzet}{fazlasi}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${TALEP_DURUM_RENK[talep.durum as TalepDurumu] || 'bg-gray-100 text-gray-700'}`}>
                            {TALEP_DURUM_ETIKET[talep.durum as TalepDurumu] || talep.durum}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right text-gray-700">{formatPara(tutar)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sevkiyatlar */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Truck className="h-4 w-4 text-gray-400" />
            Sevkiyatlar ({sevkiyatlar.length})
          </CardTitle>
          <Button size="sm" asChild>
            <Link href={`/sevkiyat/yeni?okul_id=${id}`}>
              <Plus className="h-4 w-4 mr-1" />
              Yeni Sevkiyat
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {sevkiyatlar.length === 0 ? (
            <div className="px-6 py-10 text-center text-gray-400 text-sm">
              Bu okul için henüz sevkiyat yok
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Sevkiyat No</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Tarih</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Kargo</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Takip</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {sevkiyatlar.map((sevk) => {
                    const d = SEVKIYAT_DURUM[sevk.durum ?? ''] || { etiket: sevk.durum, renk: 'bg-gray-100 text-gray-700' }
                    return (
                      <tr key={sevk.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <Link href={`/sevkiyat/${sevk.id}`} className="text-blue-600 hover:underline font-medium">
                            {sevk.sevkiyat_no}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-gray-500">{formatTarih(sevk.sevk_tarihi)}</td>
                        <td className="px-4 py-3 text-gray-700">{sevk.kargo_firmasi || '-'}</td>
                        <td className="px-4 py-3 text-gray-700 font-mono text-xs">{sevk.takip_kodu || '-'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${d.renk}`}>
                            {d.etiket}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Faturalar */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Receipt className="h-4 w-4 text-gray-400" />
            Faturalar ({faturalar.length})
          </CardTitle>
          <Button size="sm" asChild>
            <Link href={`/fatura/yeni?okul_id=${id}`}>
              <Plus className="h-4 w-4 mr-1" />
              Yeni Fatura
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {faturalar.length === 0 ? (
            <div className="px-6 py-10 text-center text-gray-400 text-sm">
              Bu okul için henüz fatura yok
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Fatura No</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Tarih</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Vade</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600">Tutar</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600">Tahsilat</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {faturalar.map((fatura) => {
                    const tahsilatToplam = ((fatura.tahsilatlar ?? []) as Array<{ tutar: number }>).reduce((s, t) => s + (t.tutar || 0), 0)
                    const kalan = (fatura.genel_toplam || 0) - tahsilatToplam
                    const d = FATURA_DURUM[fatura.durum ?? ''] || { etiket: fatura.durum, renk: 'bg-gray-100 text-gray-700' }
                    return (
                      <tr key={fatura.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">{fatura.fatura_no}</td>
                        <td className="px-4 py-3 text-gray-500">{formatTarih(fatura.fatura_tarihi)}</td>
                        <td className="px-4 py-3 text-gray-500">{formatTarih(fatura.vade_tarihi)}</td>
                        <td className="px-4 py-3 text-right text-gray-700">{formatPara(fatura.genel_toplam)}</td>
                        <td className="px-4 py-3 text-right">
                          <span className={kalan > 0 ? 'text-red-600' : 'text-green-600'}>
                            {formatPara(tahsilatToplam)}
                          </span>
                          {kalan > 0 && <div className="text-xs text-red-500">Kalan: {formatPara(kalan)}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${d.renk}`}>
                            {d.etiket}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tahsilatlar */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Banknote className="h-4 w-4 text-gray-400" />
            Tahsilatlar ({tahsilatlar.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {tahsilatlar.length === 0 ? (
            <div className="px-6 py-10 text-center text-gray-400 text-sm">
              Bu okul için henüz tahsilat yok
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Tarih</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Fatura</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-600">Tutar</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Yöntem</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Açıklama</th>
                  </tr>
                </thead>
                <tbody>
                  {tahsilatlar.map((t) => (
                    <tr key={t.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                      <td className="px-4 py-3 text-gray-500">{formatTarih(t.tahsilat_tarihi)}</td>
                      <td className="px-4 py-3 text-gray-700">{(t.faturalar as { fatura_no: string } | null)?.fatura_no || '-'}</td>
                      <td className="px-4 py-3 text-right font-medium text-green-600">{formatPara(t.tutar)}</td>
                      <td className="px-4 py-3 text-gray-500">{t.odeme_yontemi || '-'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{t.aciklama || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* İskonto Kuralları */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Percent className="h-4 w-4 text-gray-400" />
            İskonto Kuralları
          </CardTitle>
          <Button size="sm" asChild>
            <Link href={`/okullar/${id}/iskonto/yeni`}>
              <Plus className="h-4 w-4 mr-1" />
              İskonto Ekle
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {iskontoKurallari.length === 0 ? (
            <div className="px-6 py-10 text-center text-gray-400 text-sm">
              Bu okul için henüz iskonto kuralı tanımlanmamış
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Kapsam</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">İskonto</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Sabit Fiyat</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Not</th>
                  <th className="px-4 py-3 w-12"></th>
                </tr>
              </thead>
              <tbody>
                {iskontoKurallari.map((kural) => (
                  <tr key={kural.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-700">
                      {kural.urunler
                        ? <span className="font-medium">{kural.urunler.ad} <span className="text-xs text-gray-400">({kural.urunler.urun_kodu})</span></span>
                        : kural.yayinevleri
                        ? <span>{kural.yayinevleri.ad}</span>
                        : <span className="text-gray-400 italic">Tüm ürünler</span>
                      }
                    </td>
                    <td className="px-4 py-3">
                      {kural.iskonto_oran != null ? <Badge variant="default">%{kural.iskonto_oran}</Badge> : '-'}
                    </td>
                    <td className="px-4 py-3">{kural.sabit_fiyat != null ? formatPara(kural.sabit_fiyat) : '-'}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{kural.notlar || '-'}</td>
                    <td className="px-4 py-3">
                      <form action={async () => {
                        'use server'
                        await deleteIskontoKurali(kural.id, id)
                      }}>
                        <button type="submit" className="text-xs text-red-500 hover:text-red-700">Sil</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function InfoSatir({ etiket, deger }: { etiket: string; deger: string | null | undefined }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm text-gray-500 shrink-0">{etiket}</span>
      <span className="text-sm text-gray-900 text-right">{deger || '-'}</span>
    </div>
  )
}
