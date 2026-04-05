import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format } from 'date-fns'
import { tr } from 'date-fns/locale'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatTarih(tarih: string | Date | null): string {
  if (!tarih) return '-'
  return format(new Date(tarih), 'dd.MM.yyyy', { locale: tr })
}

export function formatPara(tutar: number | null): string {
  if (tutar === null || tutar === undefined) return '-'
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
  }).format(tutar)
}

export function formatSayi(sayi: number | null): string {
  if (sayi === null || sayi === undefined) return '-'
  return new Intl.NumberFormat('tr-TR').format(sayi)
}

import type { TalepDurumu } from '@/types/database.types'

export const TALEP_DURUM_ETIKET: Record<TalepDurumu, string> = {
  talep_alindi: 'Talep Alındı',
  siparis_acildi: 'Sipariş Açıldı',
  urun_bekleniyor: 'Ürün Bekleniyor',
  urun_geldi: 'Ürün Geldi',
  okul_icin_ayrildi: 'Okul İçin Ayrıldı',
  kargoya_verildi: 'Kargoya Verildi',
  teslim_edildi: 'Teslim Edildi',
  faturalanmadi: 'Faturalanmadı',
  fatura_kesildi: 'Fatura Kesildi',
  tahsilat_bekleniyor: 'Tahsilat Bekleniyor',
  tahsil_edildi: 'Tahsil Edildi',
  kapandi: 'Kapandı',
}

export const TALEP_DURUM_RENK: Record<TalepDurumu, string> = {
  talep_alindi: 'bg-yellow-100 text-yellow-800',
  siparis_acildi: 'bg-blue-100 text-blue-800',
  urun_bekleniyor: 'bg-orange-100 text-orange-800',
  urun_geldi: 'bg-cyan-100 text-cyan-800',
  okul_icin_ayrildi: 'bg-purple-100 text-purple-800',
  kargoya_verildi: 'bg-indigo-100 text-indigo-800',
  teslim_edildi: 'bg-teal-100 text-teal-800',
  faturalanmadi: 'bg-red-100 text-red-800',
  fatura_kesildi: 'bg-lime-100 text-lime-800',
  tahsilat_bekleniyor: 'bg-amber-100 text-amber-800',
  tahsil_edildi: 'bg-green-100 text-green-800',
  kapandi: 'bg-gray-100 text-gray-800',
}

export const SEVIYE_LISTESI = [
  '3 Yaş', '4 Yaş', '5 Yaş', '6 Yaş',
  '1.Sınıf', '2.Sınıf', '3.Sınıf', '4.Sınıf',
  '5.Sınıf', '6.Sınıf', '7.Sınıf', '8.Sınıf',
  '9.Sınıf', '10.Sınıf', '11.Sınıf', '12.Sınıf',
]

export const DERS_LISTESI = [
  // Dil & Edebiyat
  'Türkçe', 'Türk Dili ve Edebiyatı', 'İngilizce', 'Almanca', 'Fransızca', 'İspanyolca', 'Arapça',
  // Sayısal
  'Matematik', 'Geometri',
  // Fen
  'Fen Bilimleri', 'Fizik', 'Kimya', 'Biyoloji',
  // Sosyal
  'Sosyal Bilgiler', 'Tarih', 'Coğrafya', 'Felsefe', 'Psikoloji', 'Sosyoloji',
  // Din & Değerler
  'Din Kültürü ve Ahlak Bilgisi', 'Hz. Muhammed\'in Hayatı', 'Kuran-ı Kerim',
  // Teknoloji & Özel
  'Bilişim Teknolojileri', 'Dijital Platform', 'STEM', 'Kodlama',
  // Sanat & Beden
  'Görsel Sanatlar', 'Müzik', 'Beden Eğitimi',
  // Okul öncesi & Genel
  'Okul Öncesi', 'Drama', 'Genel', 'Diğer',
]

export const KARGO_FIRMA_LISTESI = [
  { value: 'yurtici', label: 'Yurtiçi Kargo' },
  { value: 'aras', label: 'Aras Kargo' },
  { value: 'mng', label: 'MNG Kargo' },
  { value: 'ptt', label: 'PTT Kargo' },
  { value: 'surat', label: 'Sürat Kargo' },
  { value: 'diger', label: 'Diğer' },
]
