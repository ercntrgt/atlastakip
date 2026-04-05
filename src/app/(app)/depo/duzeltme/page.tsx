'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { getUrunByBarkod } from '@/actions/urun.actions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Loader2, Search, AlertTriangle } from 'lucide-react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function StokDuzeltmePage() {
  const router = useRouter()
  const [yukleniyor, setYukleniyor] = useState(false)
  const [araniyor, setAraniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [basarili, setBasarili] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [secilenUrun, setSecilenUrun] = useState<{ id: string; ad: string; urun_kodu: string; barkod: string | null } | null>(null)
  const [aramaSonuclari, setAramaSonuclari] = useState<Array<{ id: string; ad: string; urun_kodu: string; barkod: string | null }>>([])
  const [yon, setYon] = useState<'artir' | 'azalt'>('artir')

  async function handleAra() {
    if (!arama.trim()) return
    setAraniyor(true)
    setHata(null)

    try {
      // Önce barkod ile ara
      const barkodSonuc = await getUrunByBarkod(arama.trim())
      if (barkodSonuc) {
        setSecilenUrun(barkodSonuc)
        setAramaSonuclari([])
        setAraniyor(false)
        return
      }

      // İsim/kod ile ara
      const supabase = createClient()
      const { data } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu, barkod')
        .or(`ad.ilike.%${arama}%,urun_kodu.ilike.%${arama}%`)
        .eq('aktif', true)
        .limit(10)

      if (data && data.length === 1) {
        setSecilenUrun(data[0])
        setAramaSonuclari([])
      } else if (data && data.length > 1) {
        setAramaSonuclari(data)
      } else {
        setHata('Ürün bulunamadı')
      }
    } catch {
      setHata('Arama sırasında hata oluştu')
    }
    setAraniyor(false)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!secilenUrun) return

    setYukleniyor(true)
    setHata(null)
    setBasarili(null)

    try {
      const form = e.currentTarget
      const formData = new FormData(form)
      const adet = parseInt(formData.get('adet') as string)
      const neden = formData.get('neden') as string

      if (!adet || adet <= 0) {
        setHata('Geçerli bir adet girin')
        setYukleniyor(false)
        return
      }

      const supabase = createClient()
      const { error } = await supabase
        .from('stok_hareketleri')
        .insert({
          urun_id: secilenUrun.id,
          hareket_tipi: 'duzeltme',
          adet: yon === 'artir' ? adet : -adet,
          notlar: `Düzeltme (${yon === 'artir' ? 'Artırma' : 'Azaltma'}): ${neden}`,
        })

      if (error) throw new Error(error.message)

      setBasarili(`${secilenUrun.ad} için ${yon === 'artir' ? '+' : '-'}${adet} adet stok düzeltmesi yapıldı.`)
      setSecilenUrun(null)
      setArama('')
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Düzeltme yapılamadı')
    }
    setYukleniyor(false)
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/depo">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stok Düzeltme</h1>
          <p className="text-sm text-gray-500">Sayım farkı, hasar veya kayıp düzeltmesi</p>
        </div>
      </div>

      {hata && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {hata}
        </div>
      )}

      {basarili && (
        <div className="rounded-md bg-green-50 border border-green-200 p-4 text-sm text-green-700">
          {basarili}
          <div className="mt-2">
            <Button size="sm" variant="outline" onClick={() => { setBasarili(null); router.refresh() }}>
              Yeni Düzeltme
            </Button>
          </div>
        </div>
      )}

      {!basarili && (
        <>
          {/* Ürün Arama */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ürün Seçimi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={arama}
                  onChange={(e) => setArama(e.target.value)}
                  placeholder="Ürün adı, kodu veya barkod"
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAra())}
                />
                <Button type="button" onClick={handleAra} disabled={araniyor}>
                  {araniyor ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                </Button>
              </div>

              {aramaSonuclari.length > 0 && (
                <div className="border rounded-md divide-y">
                  {aramaSonuclari.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 transition"
                      onClick={() => { setSecilenUrun(u); setAramaSonuclari([]) }}
                    >
                      <div className="font-medium text-sm">{u.ad}</div>
                      <div className="text-xs text-gray-500">{u.urun_kodu} {u.barkod ? `| ${u.barkod}` : ''}</div>
                    </button>
                  ))}
                </div>
              )}

              {secilenUrun && (
                <div className="bg-blue-50 border border-blue-200 rounded-md px-4 py-3">
                  <div className="font-medium text-sm text-blue-900">{secilenUrun.ad}</div>
                  <div className="text-xs text-blue-700">{secilenUrun.urun_kodu} {secilenUrun.barkod ? `| ${secilenUrun.barkod}` : ''}</div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Düzeltme Formu */}
          {secilenUrun && (
            <form onSubmit={handleSubmit}>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Düzeltme Bilgileri</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>İşlem Yönü</Label>
                    <Select value={yon} onValueChange={(v) => setYon(v as 'artir' | 'azalt')}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="artir">Stok Artır (+)</SelectItem>
                        <SelectItem value="azalt">Stok Azalt (-)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="adet">Adet <span className="text-red-500">*</span></Label>
                    <Input id="adet" name="adet" type="number" min={1} required placeholder="Miktar" disabled={yukleniyor} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="neden">Düzeltme Nedeni <span className="text-red-500">*</span></Label>
                    <Select name="neden" required>
                      <SelectTrigger id="neden"><SelectValue placeholder="Neden seçin" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Sayım farkı">Sayım farkı</SelectItem>
                        <SelectItem value="Hasar/kayıp">Hasar / Kayıp</SelectItem>
                        <SelectItem value="Yanlış giriş düzeltme">Yanlış giriş düzeltme</SelectItem>
                        <SelectItem value="İade">İade</SelectItem>
                        <SelectItem value="Diğer">Diğer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-3 justify-end pt-2">
                    <Button type="button" variant="outline" onClick={() => setSecilenUrun(null)}>İptal</Button>
                    <Button type="submit" disabled={yukleniyor}>
                      {yukleniyor ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />İşleniyor...</> : 'Düzeltmeyi Uygula'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </form>
          )}
        </>
      )}
    </div>
  )
}
