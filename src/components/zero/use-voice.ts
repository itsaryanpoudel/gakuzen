'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * Speaks Japanese for the Zero Course.
 * - A recorded file wins: put `public/zero/voice/<text>.mp3` (e.g. あ.mp3)
 *   and add the text to RECORDED below.
 * - Otherwise the device's own Japanese voice (Web Speech API). Most phones
 *   have one; when a device has none, `ready` is false and the lesson
 *   leaves out the listening questions.
 */
const RECORDED = new Set<string>([])

function jaVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  return voices.find((v) => v.lang === 'ja-JP') ?? voices.find((v) => v.lang?.toLowerCase().startsWith('ja')) ?? null
}

export function useJaVoice() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const check = () => setReady(Boolean(jaVoice()))
    check()
    window.speechSynthesis.addEventListener?.('voiceschanged', check)
    // some browsers fill the list late and never fire the event
    const t = window.setTimeout(check, 1200)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', check)
      window.clearTimeout(t)
    }
  }, [])

  const speak = useCallback((text: string) => {
    if (!text || typeof window === 'undefined') return
    if (RECORDED.has(text)) {
      new Audio(`/zero/voice/${encodeURIComponent(text)}.mp3`).play().catch(() => {})
      return
    }
    const voice = jaVoice()
    if (!voice) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.voice = voice
    u.lang = voice.lang || 'ja-JP'
    u.rate = 0.8
    window.speechSynthesis.speak(u)
  }, [])

  return { ready, speak }
}
