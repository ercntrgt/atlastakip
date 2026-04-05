import * as XLSX from 'xlsx'

export interface ExcelUrunSatiri {
  ad: string
  yayinevi: string
  barkod?: string
  isbn?: string
  seviye?: string
  ders?: string
  liste_fiyati: number
  iskonto_oran?: number
  sayfa_adi?: string
}

// Excel dosyasını parse et
export function parseUrunExcel(buffer: ArrayBuffer): ExcelUrunSatiri[] {
  const wb = XLSX.read(buffer, { type: 'array' })
  const sonuclar: ExcelUrunSatiri[] = []

  for (const sayfaAdi of wb.SheetNames) {
    const ws = wb.Sheets[sayfaAdi]
    const satirlar = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
      defval: null,
      raw: false,
    })

    for (const satir of satirlar) {
      const urun = normalizeSatir(satir, sayfaAdi)
      if (urun) sonuclar.push(urun)
    }
  }

  return sonuclar
}

function normalizeSatir(
  satir: Record<string, unknown>,
  sayfaAdi: string
): ExcelUrunSatiri | null {
  // Kolon adlarını normalize et - farklı başlık varyantlarını destekle
  const ad = getBirinci(satir, ['ÜRÜN', 'Ürün', 'Kitap Adı', 'Ad', 'ÜRÜN ADI', 'URÜNNo'])
  const yayinevi = getBirinci(satir, ['Yayın', 'YAYIN', 'Yayınevi', 'Yayinevı'])
  const barkod = getBirinci(satir, ['Barkod', 'BARKOD', 'EAN', 'ISBN13'])
  const isbn = getBirinci(satir, ['ISBN', 'isbn'])
  const seviye = getBirinci(satir, ['SEVİYE', 'Seviye', 'SINIF', 'DÜZEY'])
  const ders = getBirinci(satir, ['Ders', 'DERS', 'Dersler'])

  // Fiyat - BOM karakterini ve para birimi sembollerini temizle
  const fiyatHam = getBirinci(satir, [
    '2025 LİSTE FİYATI', 'LİSTE FİYATI', 'Liste Fiyatı', 'Fiyat',
    '2025 Fiyatı', 'FIYAT', 'Birim Fiyat'
  ])
  const liste_fiyati = parseFloat(
    String(fiyatHam || '0')
      .replace(/\uFEFF/g, '')  // BOM
      .replace(/[₺,\s]/g, '')
      .replace('.', '')
      .replace(',', '.')
  ) || 0

  // İskonto
  const iskontoHam = getBirinci(satir, ['İSKONTO', 'Iskonto', 'İskonto', 'İndirim'])
  let iskonto_oran: number | undefined
  if (iskontoHam) {
    const val = parseFloat(String(iskontoHam).replace(',', '.'))
    // 0.30 → 30%, 30 → 30%
    iskonto_oran = val > 0 && val <= 1 ? val * 100 : val
  }

  if (!ad || !yayinevi) return null

  // Yayınevi adı - sayfa adından da çıkarılabilir
  const yayineviAdi = yayinevi || tahminYayinevi(sayfaAdi)
  if (!yayineviAdi) return null

  return {
    ad: String(ad).trim().replace(/\uFEFF/g, ''),
    yayinevi: String(yayineviAdi).trim(),
    barkod: barkod ? String(barkod).trim() : undefined,
    isbn: isbn ? String(isbn).trim() : undefined,
    seviye: seviye ? String(seviye).trim() : undefined,
    ders: ders ? String(ders).trim() : undefined,
    liste_fiyati,
    iskonto_oran,
    sayfa_adi: sayfaAdi,
  }
}

function getBirinci(satir: Record<string, unknown>, anahtar: string[]): unknown {
  for (const key of anahtar) {
    if (satir[key] !== null && satir[key] !== undefined && satir[key] !== '') {
      return satir[key]
    }
  }
  return null
}

function tahminYayinevi(sayfaAdi: string): string | null {
  const yayinevleri: Record<string, string> = {
    'ayraç': 'Ayraç Yayınları',
    'ayrac': 'Ayraç Yayınları',
    '3 yıldız': '3 Yıldız Yayınları',
    '3 yildiz': '3 Yıldız Yayınları',
    'bora': 'Bora Dağıtım',
    'key': 'Key Yayınları',
    'timaş': 'Timaş Çocuk Yayınları',
    'timas': 'Timaş Çocuk Yayınları',
    'eğitim parkı': 'Eğitim Parkı',
    'egitim parki': 'Eğitim Parkı',
    'educat': 'Educat',
    'pearson': 'Pearson',
  }

  const lower = sayfaAdi.toLowerCase()
  for (const [anahtar, ad] of Object.entries(yayinevleri)) {
    if (lower.includes(anahtar)) return ad
  }
  return null
}

// Import sonuçlarını grupla
export function gruplandirYayineviGore(satirlar: ExcelUrunSatiri[]) {
  const gruplar = new Map<string, ExcelUrunSatiri[]>()
  for (const satir of satirlar) {
    if (!gruplar.has(satir.yayinevi)) {
      gruplar.set(satir.yayinevi, [])
    }
    gruplar.get(satir.yayinevi)!.push(satir)
  }
  return gruplar
}
