'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { GameLabels } from '@/game/constants'

/**
 * Game World (Phaser 3). Fills the screen above the site; Phaser is loaded
 * only in the browser (dynamic import) and destroyed when you leave.
 */
export function GameWorld({
  name,
  color,
  labels,
  lang,
  back,
  loading,
  rotate,
}: {
  name: string
  color: string
  labels: GameLabels
  lang: 'en' | 'ja' | 'ne'
  back: string
  loading: string
  rotate: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const router = useRouter()

  useEffect(() => {
    let stop: (() => void) | null = null
    let cancelled = false
    import('@/game/start').then(({ startGame }) => {
      if (cancelled || !box.current) return
      stop = startGame(box.current, { name, color, labels, lang, seed: 7, exit: () => router.push('/dashboard') })
      setReady(true)
    })
    // no page scrolling / pull-to-refresh while playing
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      cancelled = true
      stop?.()
      html.style.overflow = prev
    }
  }, [name, color, labels, lang])

  return (
    <div className="fixed inset-0 z-[70] select-none bg-[#8fd3ff]" style={{ touchAction: 'none' }} data-testid="game-world">
      <div ref={box} className="absolute inset-0" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center font-heading text-xl text-white drop-shadow">{loading}</div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-2">
        <Link
          href="/dashboard"
          className="pointer-events-auto rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-ink shadow"
          data-testid="game-back"
        >
          ← {back}
        </Link>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="Gakuzen" className="h-8 w-auto drop-shadow" onError={(e) => (e.currentTarget.style.display = 'none')} />
        <span className="w-20" />
      </div>
      {/* phones held upright: ask to turn sideways */}
      <div className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-ink/80 p-6 text-center text-lg font-bold text-white portrait:max-md:flex">
        📱↻ {rotate}
      </div>
    </div>
  )
}
