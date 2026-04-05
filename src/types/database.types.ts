// Nullable alanları Insert'te optional yapar (Supabase'in gerçek davranışını yansıtır)
type MakeNullableOptional<T> = {
  [K in keyof T as null extends T[K] ? K : never]?: T[K]
} & {
  [K in keyof T as null extends T[K] ? never : K]: T[K]
}

export type TalepDurumu =
  | 'talep_alindi'
  | 'siparis_acildi'
  | 'urun_bekleniyor'
  | 'urun_geldi'
  | 'okul_icin_ayrildi'
  | 'kargoya_verildi'
  | 'teslim_edildi'
  | 'faturalanmadi'
  | 'fatura_kesildi'
  | 'tahsilat_bekleniyor'
  | 'tahsil_edildi'
  | 'kapandi'

export type StokHareketTipi = 'giris' | 'okul_ayirma' | 'kargo_cikis' | 'iade_giris' | 'duzeltme'
export type FaturaDurumu = 'bekliyor' | 'kesildi' | 'iptal'
export type TahsilatDurumu = 'bekliyor' | 'kismi' | 'tamamlandi'
export type KargoFirmasi = 'yurtici' | 'aras' | 'mng' | 'ptt' | 'surat' | 'diger'
export type SevkiyatDurumu = 'hazirlaniyor' | 'kargoya_verildi' | 'teslim_edildi' | 'iade'
export type YayineviSiparisDurumu = 'acik' | 'kismi_geldi' | 'tamamlandi' | 'iptal'

export interface Database {
  public: {
    PostgrestVersion: "12"
    Tables: {
      tedarikciler: {
        Row: {
          id: string
          ad: string
          kod: string
          yetkili_ad: string | null
          yetkili_tel: string | null
          yetkili_email: string | null
          adres: string | null
          aktif: boolean
          notlar: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['tedarikciler']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['tedarikciler']['Insert']>
        Relationships: []
      }
      kullanici_profilleri: {
        Row: {
          id: string
          ad_soyad: string | null
          email: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['kullanici_profilleri']['Row'], 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['kullanici_profilleri']['Insert']>
        Relationships: []
      }
      yayinevleri: {
        Row: {
          id: string
          kod: string
          ad: string
          yetkili_ad: string | null
          yetkili_tel: string | null
          yetkili_email: string | null
          adres: string | null
          aktif: boolean
          notlar: string | null
          tedarikci_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['yayinevleri']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['yayinevleri']['Insert']>
        Relationships: []
      }
      urunler: {
        Row: {
          id: string
          barkod: string | null
          isbn: string | null
          urun_kodu: string
          ad: string
          yayinevi_id: string
          tedarikci_id: string | null
          seviye: string | null
          ders: string | null
          liste_fiyati: number
          kdv_orani: number
          para_birimi: string
          kritik_stok: number
          aktif: boolean
          aciklama: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['urunler']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['urunler']['Insert']>
        Relationships: []
      }
      setler: {
        Row: {
          id: string
          set_kodu: string
          ad: string
          seviye: string | null
          ders: string | null
          yayinevi_id: string | null
          aktif: boolean
          notlar: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['setler']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['setler']['Insert']>
        Relationships: []
      }
      set_icerikleri: {
        Row: {
          id: string
          set_id: string
          urun_id: string
          adet: number
          zorunlu: boolean
          sira: number
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['set_icerikleri']['Row'], 'id'>>
        Update: Partial<Database['public']['Tables']['set_icerikleri']['Insert']>
        Relationships: []
      }
      okullar: {
        Row: {
          id: string
          okul_kodu: string
          ad: string
          sehir: string | null
          ilce: string | null
          adres: string | null
          yetkili_ad: string | null
          yetkili_tel: string | null
          yetkili_email: string | null
          whatsapp_tel: string | null
          vergi_no: string | null
          vergi_dairesi: string | null
          fatura_tipi: string
          odeme_vadesi_gun: number
          aktif: boolean
          notlar: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['okullar']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['okullar']['Insert']>
        Relationships: []
      }
      iskonto_kurallari: {
        Row: {
          id: string
          okul_id: string
          yayinevi_id: string | null
          urun_id: string | null
          set_id: string | null
          tedarikci_id: string | null
          iskonto_tipi: string
          iskonto_oran: number | null
          sabit_fiyat: number | null
          gecerlilik_bas: string | null
          gecerlilik_bit: string | null
          aktif: boolean
          notlar: string | null
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['iskonto_kurallari']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['iskonto_kurallari']['Insert']>
        Relationships: []
      }
      talepler: {
        Row: {
          id: string
          talep_no: string
          okul_id: string
          durum: TalepDurumu
          talep_tarihi: string
          istenen_tarih: string | null
          aciklama: string | null
          notlar: string | null
          olusturan_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['talepler']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['talepler']['Insert']>
        Relationships: []
      }
      talep_kalemleri: {
        Row: {
          id: string
          talep_id: string
          urun_id: string | null
          set_id: string | null
          istenen_adet: number
          onaylanan_adet: number | null
          birim_fiyat: number | null
          iskonto_oran: number | null
          toplam_tutar: number | null
          notlar: string | null
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['talep_kalemleri']['Row'], 'id'>>
        Update: Partial<Database['public']['Tables']['talep_kalemleri']['Insert']>
        Relationships: []
      }
      yayinevi_siparisleri: {
        Row: {
          id: string
          siparis_no: string
          yayinevi_id: string
          durum: YayineviSiparisDurumu
          siparis_tarihi: string
          tahmini_gelis: string | null
          siparis_kanali: string
          toplam_tutar: number | null
          notlar: string | null
          olusturan_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['yayinevi_siparisleri']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['yayinevi_siparisleri']['Insert']>
        Relationships: []
      }
      stok_hareketleri: {
        Row: {
          id: string
          urun_id: string
          hareket_tipi: StokHareketTipi
          adet: number
          barkod_okuma: string | null
          yayinevi_siparis_id: string | null
          talep_id: string | null
          talep_kalem_id: string | null
          sevkiyat_id: string | null
          notlar: string | null
          olusturan_id: string | null
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['stok_hareketleri']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['stok_hareketleri']['Insert']>
        Relationships: []
      }
      sevkiyatlar: {
        Row: {
          id: string
          sevkiyat_no: string
          okul_id: string
          kargo_firmasi: KargoFirmasi | null
          takip_kodu: string | null
          kargo_ucreti: number | null
          sevk_tarihi: string
          teslim_tarihi: string | null
          durum: SevkiyatDurumu
          notlar: string | null
          olusturan_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['sevkiyatlar']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['sevkiyatlar']['Insert']>
        Relationships: []
      }
      faturalar: {
        Row: {
          id: string
          fatura_no: string
          okul_id: string
          sevkiyat_id: string | null
          talep_id: string | null
          fatura_tarihi: string
          vade_tarihi: string | null
          toplam_tutar: number
          kdv_orani: number
          kdv_tutari: number
          genel_toplam: number
          durum: FaturaDurumu
          muhasebe_ref: string | null
          notlar: string | null
          olusturan_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['faturalar']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['faturalar']['Insert']>
        Relationships: []
      }
      fatura_kalemleri: {
        Row: {
          id: string
          fatura_id: string
          urun_id: string | null
          aciklama: string | null
          adet: number
          birim_fiyat: number
          iskonto_oran: number | null
          iskonto_tutar: number | null
          kdv_oran: number
          satir_toplam: number
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['fatura_kalemleri']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['fatura_kalemleri']['Insert']>
        Relationships: []
      }
      okul_kitap_sablonlari: {
        Row: {
          id: string
          okul_id: string
          urun_id: string
          yil: number
          adet: number
          notlar: string | null
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['okul_kitap_sablonlari']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['okul_kitap_sablonlari']['Insert']>
        Relationships: []
      }
      tahsilatlar: {
        Row: {
          id: string
          fatura_id: string | null
          okul_id: string
          tahsilat_tarihi: string
          tutar: number
          odeme_yontemi: string
          banka: string | null
          aciklama: string | null
          muhasebe_ref: string | null
          durum: TahsilatDurumu
          olusturan_id: string | null
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['tahsilatlar']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['tahsilatlar']['Insert']>
        Relationships: []
      }
      yayinevi_siparis_kalemleri: {
        Row: {
          id: string
          siparis_id: string
          urun_id: string
          istenen_adet: number
          alis_fiyati: number | null
          teslim_adet: number | null
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['yayinevi_siparis_kalemleri']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['yayinevi_siparis_kalemleri']['Insert']>
        Relationships: []
      }
      sevkiyat_kalemleri: {
        Row: {
          id: string
          sevkiyat_id: string
          talep_kalem_id: string
          sevk_adet: number
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['sevkiyat_kalemleri']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['sevkiyat_kalemleri']['Insert']>
        Relationships: []
      }
      eslesme_kayitlari: {
        Row: {
          id: string
          stok_hareket_id: string
          talep_kalem_id: string
          eslesen_adet: number
          ai_oneri: boolean
          onaylayan_id: string | null
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['eslesme_kayitlari']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['eslesme_kayitlari']['Insert']>
        Relationships: []
      }
      agent_sohbetleri: {
        Row: {
          id: string
          kullanici_id: string | null
          baslik: string | null
          created_at: string
          updated_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['agent_sohbetleri']['Row'], 'id' | 'created_at' | 'updated_at'>>
        Update: Partial<Database['public']['Tables']['agent_sohbetleri']['Insert']>
        Relationships: []
      }
      agent_mesajlari: {
        Row: {
          id: string
          sohbet_id: string
          rol: 'user' | 'assistant' | 'tool'
          icerik: string | null
          tool_name: string | null
          tool_input: Record<string, unknown> | null
          tool_output: Record<string, unknown> | null
          created_at: string
        }
        Insert: MakeNullableOptional<Omit<Database['public']['Tables']['agent_mesajlari']['Row'], 'id' | 'created_at'>>
        Update: Partial<Database['public']['Tables']['agent_mesajlari']['Insert']>
        Relationships: []
      }
    }
    Views: {
      v_stok_anlik: {
        Row: {
          urun_id: string
          urun_kodu: string
          ad: string
          barkod: string | null
          seviye: string | null
          ders: string | null
          kritik_stok: number
          yayinevi: string
          yayinevi_kod: string
          mevcut_stok: number
          ayrilmis_stok: number
          serbest_stok: number
        }
        Relationships: []
      }
      v_kritik_stok: {
        Row: {
          urun_id: string
          urun_kodu: string
          ad: string
          barkod: string | null
          kritik_stok: number
          yayinevi: string
          mevcut_stok: number
          ayrilmis_stok: number
          serbest_stok: number
          stok_fark: number
        }
        Relationships: []
      }
    }
    Functions: {
      sonraki_numara: {
        Args: { p_prefix: string }
        Returns: string
      }
      hesapla_net_fiyat: {
        Args: { p_okul_id: string; p_urun_id: string; p_liste_fiyati: number }
        Returns: number
      }
      get_urun_stok: {
        Args: { p_urun_id: string }
        Returns: { mevcut_stok: number; ayrilmis_stok: number; serbest_stok: number }[]
      }
      get_bekleyen_isler: {
        Args: Record<string, never>
        Returns: { kategori: string; adet: number }[]
      }
    }
  }
}
