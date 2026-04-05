'use client'

import { useEffect, useRef, useCallback } from 'react'

interface BarkodScannerOptions {
  onScan: (barkod: string) => void
  minLength?: number
  scanTimeout?: number
  aktif?: boolean
}

/**
 * USB barkod okuyucu hook.
 * USB barkod okuyucular klavye emülasyonu yapar:
 * - Karakterleri hızla gönderir (tipik <50ms aralarla)
 * - Sonuna Enter (keyCode 13) basar
 * - Bu hook hızı tespit edip barkod mı yoksa normal klavye mi ayırt eder
 */
export function useBarkodScanner({
  onScan,
  minLength = 6,
  scanTimeout = 150,
  aktif = true,
}: BarkodScannerOptions) {
  const bufferRef = useRef<string>('')
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const sonKarTarihRef = useRef<number>(0)

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!aktif) return

      // Input/textarea odakta ise yakalamaya çalışma
      const hedef = e.target as HTMLElement
      const inputOdakta =
        hedef.tagName === 'INPUT' ||
        hedef.tagName === 'TEXTAREA' ||
        hedef.isContentEditable

      if (inputOdakta) return

      const simdi = Date.now()
      const gecenSure = simdi - sonKarTarihRef.current
      sonKarTarihRef.current = simdi

      // Enter → barkodu işle
      if (e.key === 'Enter') {
        const barkod = bufferRef.current.trim()
        if (barkod.length >= minLength) {
          onScan(barkod)
          e.preventDefault()
        }
        bufferRef.current = ''
        clearTimeout(timerRef.current)
        return
      }

      // Yazdırılabilir karakter
      if (e.key.length === 1) {
        // Çok yavaş yazıyorsa (>300ms) → normal klavye, buffer'ı sıfırla
        if (bufferRef.current.length > 0 && gecenSure > 300) {
          bufferRef.current = ''
        }

        bufferRef.current += e.key

        // scanTimeout ms sonra giriş gelmezse buffer'ı temizle
        clearTimeout(timerRef.current)
        timerRef.current = setTimeout(() => {
          bufferRef.current = ''
        }, scanTimeout)
      }
    },
    [onScan, minLength, scanTimeout, aktif]
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      clearTimeout(timerRef.current)
    }
  }, [handleKeyDown])
}
