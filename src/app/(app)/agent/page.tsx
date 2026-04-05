'use client'

import { useState, useTransition, useRef, useEffect } from 'react'
import { sendAgentMessage, getSohbetler, getSohbetMesajlari } from '@/actions/agent.actions'
import type { MesajParam } from '@/actions/agent.actions'
import { Button } from '@/components/ui/button'
import { Bot, User, Send, Plus, MessageSquare } from 'lucide-react'

type Sohbet = Awaited<ReturnType<typeof getSohbetler>>[number]
type Mesaj = { rol: 'user' | 'assistant'; icerik: string }

export default function AgentPage() {
  const [sohbetler, setSohbetler] = useState<Sohbet[]>([])
  const [aktifSohbetId, setAktifSohbetId] = useState<string | null>(null)
  const [mesajlar, setMesajlar] = useState<Mesaj[]>([])
  const [input, setInput] = useState('')
  const [isPending, startTransition] = useTransition()
  const altRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    getSohbetler().then(setSohbetler).catch(() => setSohbetler([]))
  }, [])

  useEffect(() => {
    altRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mesajlar])

  const sohbetYukle = async (sohbetId: string) => {
    const gecmis = await getSohbetMesajlari(sohbetId).catch(() => [])
    const mesajListesi: Mesaj[] = gecmis
      .filter((m) => m.rol === 'user' || m.rol === 'assistant')
      .map((m) => ({
        rol: m.rol as 'user' | 'assistant',
        icerik: m.icerik ?? '',
      }))
    setMesajlar(mesajListesi)
    setAktifSohbetId(sohbetId)
  }

  const yeniSohbet = () => {
    setAktifSohbetId(null)
    setMesajlar([])
  }

  const handleGonder = () => {
    if (!input.trim() || isPending) return

    const mesaj = input.trim()
    setInput('')

    const mevcutMesajlar: Mesaj[] = [...mesajlar, { rol: 'user', icerik: mesaj }]
    setMesajlar(mevcutMesajlar)

    const gecmis: MesajParam[] = mesajlar.map((m) => ({ rol: m.rol, icerik: m.icerik }))

    startTransition(async () => {
      try {
        const { sohbetId, cevap } = await sendAgentMessage(aktifSohbetId, gecmis, mesaj)
        setMesajlar((prev) => [...prev, { rol: 'assistant', icerik: cevap }])

        if (!aktifSohbetId) {
          setAktifSohbetId(sohbetId)
          const guncelSohbetler = await getSohbetler().catch(() => sohbetler)
          setSohbetler(guncelSohbetler)
        }
      } catch (err) {
        const mesaj = err instanceof Error ? err.message : 'Bir hata oluştu. Lütfen tekrar deneyin.'
        setMesajlar((prev) => [
          ...prev,
          { rol: 'assistant', icerik: `Hata: ${mesaj}` },
        ])
      }
    })
  }

  return (
    <div className="flex h-[calc(100vh-2rem)] gap-4">
      {/* Sol Panel - Sohbet Listesi */}
      <div className="w-56 flex-shrink-0 flex flex-col gap-2">
        <Button onClick={yeniSohbet} variant="outline" size="sm" className="w-full">
          <Plus className="h-4 w-4 mr-2" />
          Yeni Sohbet
        </Button>
        <div className="flex-1 overflow-y-auto space-y-1">
          {sohbetler.map((s) => (
            <button
              key={s.id}
              onClick={() => sohbetYukle(s.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                aktifSohbetId === s.id
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <div className="flex items-start gap-2">
                <MessageSquare className="h-3.5 w-3.5 mt-0.5 flex-shrink-0 opacity-50" />
                <span className="line-clamp-2 text-xs">{s.baslik ?? 'Sohbet'}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Sağ Panel - Chat */}
      <div className="flex-1 flex flex-col rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        {/* Başlık */}
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-gray-100">
          <div className="h-8 w-8 rounded-lg bg-gray-900 flex items-center justify-center flex-shrink-0">
            <Bot className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">Operasyon Asistanı</div>
            <div className="text-xs text-gray-500">Stok, sipariş, sevkiyat ve tahsilat bilgilerini sorgulayın</div>
          </div>
        </div>

        {/* Mesaj Alanı */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {mesajlar.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-3">
              <Bot className="h-12 w-12 text-gray-200" />
              <div className="text-gray-500 text-sm font-medium">Nasıl yardımcı olabilirim?</div>
              <div className="text-gray-400 text-xs space-y-1">
                <div>• &quot;Kaç adet X ürünü var?&quot;</div>
                <div>• &quot;Bekleyen siparişler neler?&quot;</div>
                <div>• &quot;Vadesi geçmiş faturalar?&quot;</div>
                <div>• &quot;X okulunun durumu nedir?&quot;</div>
              </div>
            </div>
          )}

          {mesajlar.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.rol === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.rol === 'assistant' && (
                <div className="h-7 w-7 rounded-lg bg-gray-900 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Bot className="h-3.5 w-3.5 text-white" />
                </div>
              )}
              <div
                className={`max-w-[75%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.rol === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-900'
                }`}
              >
                {m.icerik}
              </div>
              {m.rol === 'user' && (
                <div className="h-7 w-7 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <User className="h-3.5 w-3.5 text-white" />
                </div>
              )}
            </div>
          ))}

          {isPending && (
            <div className="flex gap-3 justify-start">
              <div className="h-7 w-7 rounded-lg bg-gray-900 flex items-center justify-center flex-shrink-0">
                <Bot className="h-3.5 w-3.5 text-white" />
              </div>
              <div className="bg-gray-100 rounded-xl px-4 py-3 text-sm text-gray-500">
                <span className="inline-flex gap-1">
                  <span className="animate-bounce" style={{ animationDelay: '0ms' }}>•</span>
                  <span className="animate-bounce" style={{ animationDelay: '150ms' }}>•</span>
                  <span className="animate-bounce" style={{ animationDelay: '300ms' }}>•</span>
                </span>
              </div>
            </div>
          )}
          <div ref={altRef} />
        </div>

        {/* Input */}
        <div className="border-t border-gray-100 p-4">
          <div className="flex gap-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleGonder()
                }
              }}
              placeholder="Bir şey sorun... (Enter ile gönder)"
              disabled={isPending}
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            />
            <Button onClick={handleGonder} disabled={isPending || !input.trim()} size="sm">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
