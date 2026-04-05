import type Anthropic from '@anthropic-ai/sdk'

export const AGENT_TOOLS: Anthropic.Tool[] = [
  // ===== OKUMA ARAÇLARI =====
  {
    name: 'get_pending_orders',
    description: 'Yayınevine sipariş açılmamış, bekleyen talep kalemlerini listeler. "bekleyen sipariş var mı", "yayınevine geçmem gereken talepler" gibi sorulara cevap verir.',
    input_schema: {
      type: 'object' as const,
      properties: {
        okul_kodu: { type: 'string', description: 'Belirli okul filtresi (opsiyonel)' },
        yayinevi_kodu: { type: 'string', description: 'Belirli yayınevi filtresi (opsiyonel)' },
      },
    },
  },
  {
    name: 'get_stock',
    description: 'Belirli bir ürünün mevcut stok durumunu getirir. Toplam, ayrılmış ve serbest stok bilgisi döner.',
    input_schema: {
      type: 'object' as const,
      properties: {
        arama: { type: 'string', description: 'Ürün adı, kodu veya barkod' },
      },
      required: ['arama'],
    },
  },
  {
    name: 'match_incoming',
    description: 'Depoya gelen ürünü açık okul siparişlerine FIFO sırasıyla dağıtır. "X adet geldi, dağıt" komutlarını işler. onay_bekle:true ise sadece öneri döner.',
    input_schema: {
      type: 'object' as const,
      properties: {
        urun_adi: { type: 'string', description: 'Ürün adı veya kodu' },
        adet: { type: 'number', description: 'Gelen ürün adedi' },
        onay_bekle: { type: 'boolean', description: 'true ise öneri döner, uygulamaz (varsayılan: true)' },
      },
      required: ['urun_adi', 'adet'],
    },
  },
  {
    name: 'get_school_status',
    description: 'Bir okulun tüm aktif siparişlerinin, sevkiyatların, faturaların ve tahsilatların özetini getirir.',
    input_schema: {
      type: 'object' as const,
      properties: {
        okul_adi: { type: 'string', description: 'Okul adı veya kodu' },
      },
      required: ['okul_adi'],
    },
  },
  {
    name: 'get_unshipped',
    description: 'Ürünü hazır (okul_icin_ayrildi durumunda) ama kargoya verilmemiş siparişleri listeler.',
    input_schema: {
      type: 'object' as const,
      properties: {},
    },
  },
  {
    name: 'get_uninvoiced',
    description: 'Kargoya verilmiş veya teslim edilmiş ama fatura kesilmemiş sevkiyatları listeler.',
    input_schema: {
      type: 'object' as const,
      properties: {},
    },
  },
  {
    name: 'get_unpaid',
    description: 'Fatura kesilmiş ama tahsilatı gelmemiş kayıtları listeler.',
    input_schema: {
      type: 'object' as const,
      properties: {
        vade_gecmis_mi: { type: 'boolean', description: 'Sadece vadesi geçmişleri getir' },
      },
    },
  },
  {
    name: 'get_set_contents',
    description: 'Bir setin içerdiği kitap ve materyalleri listeler.',
    input_schema: {
      type: 'object' as const,
      properties: {
        set_adi: { type: 'string', description: 'Set adı veya kodu' },
      },
      required: ['set_adi'],
    },
  },
  {
    name: 'get_daily_summary',
    description: 'Bugünkü operasyon özetini getirir: alınan talepler, gelen ürünler, yapılan sevkiyatlar, bekleyen işler.',
    input_schema: {
      type: 'object' as const,
      properties: {},
    },
  },
  {
    name: 'search_orders',
    description: 'Sipariş, talep veya sevkiyat arama. Belirli bir okul, ürün veya durum için arama yapar.',
    input_schema: {
      type: 'object' as const,
      properties: {
        arama: { type: 'string', description: 'Arama terimi (okul adı, ürün adı, talep no vs.)' },
        tur: {
          type: 'string',
          enum: ['talep', 'siparis', 'sevkiyat', 'fatura'],
          description: 'Arama yapılacak alan',
        },
      },
      required: ['arama'],
    },
  },
  {
    name: 'get_unmatched_stock',
    description: 'Depoya girmiş ama henüz bir okula eşleştirilmemiş stok girişlerini listeler. "eşleştirme bekleyen ürün var mı" sorusuna cevap verir.',
    input_schema: {
      type: 'object' as const,
      properties: {},
    },
  },
  // ===== YAZMA ARAÇLARI =====
  {
    name: 'add_stock',
    description: 'Depoya ürün girişi yapar. "depoya 50 adet X ürün geldi" gibi komutları işler. Stok hareketi oluşturur.',
    input_schema: {
      type: 'object' as const,
      properties: {
        urun_adi: { type: 'string', description: 'Ürün adı, kodu veya barkod' },
        adet: { type: 'number', description: 'Gelen adet' },
        notlar: { type: 'string', description: 'Ek not (opsiyonel)' },
      },
      required: ['urun_adi', 'adet'],
    },
  },
  {
    name: 'adjust_stock',
    description: 'Stok düzeltmesi yapar. Sayım farkı, kayıp/hasar gibi durumlarda kullanılır. Pozitif veya negatif adet verilebilir.',
    input_schema: {
      type: 'object' as const,
      properties: {
        urun_adi: { type: 'string', description: 'Ürün adı, kodu veya barkod' },
        adet: { type: 'number', description: 'Düzeltme miktarı (pozitif: artır, negatif: azalt)' },
        neden: { type: 'string', description: 'Düzeltme nedeni (sayım farkı, hasar, kayıp vs.)' },
      },
      required: ['urun_adi', 'adet', 'neden'],
    },
  },
  {
    name: 'apply_matching',
    description: 'Daha önce match_incoming ile önerilen dağıtımı uygular. Stok çıkışı ve eşleştirme kayıtlarını oluşturur.',
    input_schema: {
      type: 'object' as const,
      properties: {
        urun_adi: { type: 'string', description: 'Ürün adı veya kodu' },
        dagitim: {
          type: 'array',
          description: 'Dağıtım listesi',
          items: {
            type: 'object',
            properties: {
              talep_kalem_id: { type: 'string' },
              adet: { type: 'number' },
            },
            required: ['talep_kalem_id', 'adet'],
          },
        },
      },
      required: ['urun_adi', 'dagitim'],
    },
  },
  {
    name: 'update_status',
    description: 'Bir talebin, sevkiyatın veya faturanın durumunu günceller. "bu siparişi kargoya verildi yap", "teslim edildi işaretle" gibi komutları işler.',
    input_schema: {
      type: 'object' as const,
      properties: {
        kayit_tipi: {
          type: 'string',
          enum: ['talep', 'sevkiyat'],
          description: 'Güncelleme yapılacak kayıt tipi',
        },
        kayit_no: { type: 'string', description: 'Talep no (T-2024-0001) veya Sevkiyat no (SEV-2024-0001)' },
        yeni_durum: { type: 'string', description: 'Yeni durum değeri' },
        notlar: { type: 'string', description: 'Ek not (opsiyonel)' },
      },
      required: ['kayit_tipi', 'kayit_no', 'yeni_durum'],
    },
  },
  {
    name: 'create_request',
    description: 'Yeni bir okul talebi oluşturur. "X okulu Y ürün istedi" gibi komutları işler.',
    input_schema: {
      type: 'object' as const,
      properties: {
        okul_adi: { type: 'string', description: 'Okul adı' },
        kalemler: {
          type: 'array',
          description: 'Talep kalemleri',
          items: {
            type: 'object',
            properties: {
              urun_adi: { type: 'string', description: 'Ürün adı veya kodu' },
              adet: { type: 'number', description: 'İstenen adet' },
            },
            required: ['urun_adi', 'adet'],
          },
        },
        notlar: { type: 'string', description: 'Talep notu (opsiyonel)' },
      },
      required: ['okul_adi', 'kalemler'],
    },
  },
  {
    name: 'list_products',
    description: 'Ürünleri listeler veya arar. Yayınevi veya seviye filtresi uygulanabilir.',
    input_schema: {
      type: 'object' as const,
      properties: {
        arama: { type: 'string', description: 'Ürün adı, kodu veya barkod (opsiyonel)' },
        yayinevi: { type: 'string', description: 'Yayınevi adı veya kodu filtresi (opsiyonel)' },
        limit: { type: 'number', description: 'Sonuç limiti (varsayılan: 20)' },
      },
    },
  },
  {
    name: 'list_schools',
    description: 'Okulları listeler veya arar.',
    input_schema: {
      type: 'object' as const,
      properties: {
        arama: { type: 'string', description: 'Okul adı veya şehir (opsiyonel)' },
      },
    },
  },
]
