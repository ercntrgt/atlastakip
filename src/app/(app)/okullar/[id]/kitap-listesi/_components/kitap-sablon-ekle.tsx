'use client'

import { useState, useRef, useEffect } from 'react'
import { addKitapSablonu } from '@/actions/okul.actions'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Plus, Search, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { formatPara } from '@/lib/utils'

type UrunSonuc = { id: string; ad: string; urun_kodu: string; liste_fiyati: number }

export default function KitapSablonEkle({ okulId, buYil }: { okulId: string; buYil: number }) {
  const [acik, setAcik] = useState(false)
  const [urunArama, setUrunArama] = useState('')
  const [sonuclar, setSonuclar] = useState<UrunSonuc[]>([])
  const [seciliUrun, setSeciliUrun] = useState<UrunSonuc | null>(null)
  const [adet, setAdet] = useState(1)
  const [yil, setYil] = useState(buYil)
  const [aramaYukleniyor, setAramaYukleniyor] = useState(false)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [basari, setBasari] = useState(false)
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const supabase = createClient()

  useEffect(() => {
    if (!urunArama || urunArama.length < 2) { setSonuclar([]); return }
    if (timeout.current) clearTimeout(timeout.current)
    timeout.current = setTimeout(async () => {
      setAramaYukleniyor(true)
      const { data } = await supabase
        .from('urunler')
        .select('id, ad, urun_kodu, liste_fiyati')
        .eq('aktif', true)
        .or(`ad.ilike.%${urunArama}%,urun_kodu.ilike.%${urunArama}%`)
        .limit(8)
      setSonuclar((data as UrunSonuc[]) || [])
      setAramaYukleniyor(false)
    }, 300)
  }, [urunArama])

  async function handleEkle() {
    if (!seciliUrun) return
    setYukleniyor(true)
    setHata(null)
    try {
      await addKitapSablonu(okulId, seciliUrun.id, adet, yil)
      setSeciliUrun(null)
      setUrunArama('')
      setSonuclar([])
      setAdet(1)
      setBasari(true)
      setTimeout(() => setBasari(false), 2000)
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Eklenemedi')
    }
    setYukleniyor(false)
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
      <button
        onClick={() => setAcik(!acik)}
        className="w-full flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
          <Plus className="h-4 w-4 text-blue-500" />
          Manuel Kitap Ekle
        </div>
        {acik ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
      </button>

      {acik && (
        <div className="px-5 pb-5 pt-2 border-t border-gray-100 space-y-4">
          {hata && <p className="text-sm text-red-600">{hata}</p>}
          {basari && <p className="text-sm text-green-600">Kitap listeye eklendi.</p>}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-medium text-gray-600">Ürün Ara</label>
              {!seciliUrun ? (
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Ürün adı veya kodu..."
                    value={urunArama}
                    onChange={(e) => setUrunArama(e.target.value)}
                    className="pl-8"
                  />
                  {aramaYukleniyor && <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-gray-400" />}
                  {sonuclar.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-auto">
                      {sonuclar.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => { setSeciliUrun(u); setSonuclar([]) }}
                          className="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm"
                        >
                          <div className="font-medium">{u.ad}</div>
                          <div className="text-xs text-gray-400">{u.urun_kodu} · {formatPara(u.liste_fiyati)}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded px-3 py-2">
                  <div>
                    <div className="text-sm font-medium text-blue-900">{seciliUrun.ad}</div>
                    <div className="text-xs text-blue-500">{seciliUrun.urun_kodu}</div>
                  </div>
                  <button onClick={() => setSeciliUrun(null)} className="text-blue-400 hover:text-blue-600 text-xs">Değiştir</button>
                </div>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-600">Adet</label>
              <Input
                type="number"
                min={1}
                value={adet}
                onChange={(e) => setAdet(parseInt(e.target.value) || 1)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-600">Yıl</label>
              <Input
                type="number"
                min={2020}
                max={2040}
                value={yil}
                onChange={(e) => setYil(parseInt(e.target.value) || buYil)}
              />
            </div>
          </div>

          <Button size="sm" onClick={handleEkle} disabled={!seciliUrun || yukleniyor}>
            {yukleniyor ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4 mr-1" />Listeye Ekle</>}
          </Button>
        </div>
      )}
    </div>
  )
}
