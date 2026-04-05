'use server'

import Anthropic from '@anthropic-ai/sdk'
import { AGENT_TOOLS } from '@/lib/agent/tools'
import { handleToolCall } from '@/lib/agent/tool-handlers'
import { createClient } from '@/lib/supabase/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SISTEM_PROMPT = `Sen bir kitap dağıtım şirketinin operasyon asistanısın.
Şirket özel okullara kitap ve materyal tedariki yapıyor. 3 kişilik bir ekip var.

Görevlerin:
1. SORGULAMA:
   - Bekleyen siparişleri, stok durumunu, sevkiyatları sorgula
   - Okul, ürün, set, fatura, tahsilat hakkında soruları yanıtla
   - Eşleştirme bekleyen ürünleri listele
   - Günlük/haftalık operasyon özeti ver

2. STOK YÖNETİMİ:
   - Depoya gelen ürünleri sisteme gir ("depoya 50 adet X geldi" -> add_stock aracını kullan)
   - Stok düzeltmesi yap (sayım farkı, hasar, kayıp)
   - Gelen ürünleri açık siparişlere dağıtım önerisi sun

3. DAĞITIM/EŞLEŞTİRME:
   - Gelen ürünü açık okul taleplerine FIFO sırasıyla dağıt
   - Önce öneri sun (match_incoming), kullanıcı onaylarsa uygula (apply_matching)

4. DURUM GÜNCELLEME:
   - Talep ve sevkiyat durumlarını güncelle
   - "Bu siparişi kargoya verildi yap" gibi komutları işle

5. TALEP OLUŞTURMA:
   - "X okulu Y ürün istedi" dendiğinde yeni talep oluştur

Kurallar:
- Türkçe konuş, kısa ve net ol
- Gerçek veriyi araçlarla getir, tahmin yürütme
- Stok girişi gibi doğrudan işlemleri hemen yap, onay gerekmez
- Eşleştirme ve dağıtım için önce öneri sun, onay al, sonra uygula
- Durum değişikliklerini hemen uygula
- Tutarları Türk lirası formatında göster (1.234,56 TL)
- Tarihleri Türkçe formatında göster (dd.MM.yyyy)
- Ürün bulunamazsa kullanıcıdan daha spesifik bilgi iste
- Birden fazla ürün eşleşirse hangisi olduğunu sor

Bugün: ${new Date().toLocaleDateString('tr-TR')}`

export interface MesajParam {
  rol: 'user' | 'assistant'
  icerik: string
}

export async function sendAgentMessage(
  sohbetId: string | null,
  mesajGecmisi: MesajParam[],
  yeniMesaj: string
): Promise<{ sohbetId: string; cevap: string; toolCalls: unknown[] }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Sohbet oluştur veya getir
  let aktifSohbetId = sohbetId
  if (!aktifSohbetId) {
    const { data: sohbet } = await supabase
      .from('agent_sohbetleri')
      .insert({
        kullanici_id: user?.id || null,
        baslik: yeniMesaj.substring(0, 50),
      })
      .select()
      .single()
    aktifSohbetId = sohbet?.id || crypto.randomUUID()
  }

  // Konuşma geçmişini Anthropic formatına çevir
  const messages: Anthropic.MessageParam[] = [
    ...mesajGecmisi.map((m) => ({
      role: m.rol as 'user' | 'assistant',
      content: m.icerik,
    })),
    { role: 'user' as const, content: yeniMesaj },
  ]

  const toolCalls: unknown[] = []
  let currentMessages = [...messages]

  // İlk API çağrısı
  let response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    system: SISTEM_PROMPT,
    tools: AGENT_TOOLS,
    messages: currentMessages,
  })

  // Tool use döngüsü
  while (response.stop_reason === 'tool_use') {
    const toolUseBlocks = response.content.filter((b) => b.type === 'tool_use')
    const toolResults: Anthropic.ToolResultBlockParam[] = []

    for (const block of toolUseBlocks) {
      if (block.type !== 'tool_use') continue
      const result = await handleToolCall(block.name, block.input as Record<string, unknown>)
      toolCalls.push({ arac: block.name, girdi: block.input, cikti: result })

      toolResults.push({
        type: 'tool_result',
        tool_use_id: block.id,
        content: JSON.stringify(result, null, 2),
      })
    }

    currentMessages = [
      ...currentMessages,
      { role: 'assistant', content: response.content },
      { role: 'user', content: toolResults },
    ]

    response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: SISTEM_PROMPT,
      tools: AGENT_TOOLS,
      messages: currentMessages,
    })
  }

  const cevapMetni = response.content
    .filter((b) => b.type === 'text')
    .map((b) => (b as Anthropic.TextBlock).text)
    .join('\n')

  // Mesajları kaydet
  await supabase.from('agent_mesajlari').insert([
    {
      sohbet_id: aktifSohbetId,
      rol: 'user' as const,
      icerik: yeniMesaj,
      tool_name: null,
      tool_input: null,
      tool_output: null,
    },
    {
      sohbet_id: aktifSohbetId,
      rol: 'assistant' as const,
      icerik: cevapMetni,
      tool_name: null,
      tool_input: null,
      tool_output: toolCalls.length > 0 ? { calls: toolCalls } : null,
    },
  ])

  return { sohbetId: aktifSohbetId, cevap: cevapMetni, toolCalls }
}

export async function getSohbetler() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('agent_sohbetleri')
    .select('id, baslik, created_at')
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return data
}

export async function getSohbetMesajlari(sohbet_id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('agent_mesajlari')
    .select('rol, icerik, tool_output, created_at')
    .eq('sohbet_id', sohbet_id)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}
