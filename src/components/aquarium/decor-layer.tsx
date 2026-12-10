'use client'

import { useEffect, useRef } from 'react'
import type { TankDecor } from '@/lib/decor'
import { flagUrl } from '@/lib/countries'
import { DecorArt, Diver } from './decor-art'

/** rock-like items stand further back (smaller, higher up) */
const BACK_ITEMS = new Set(['kanji_stone', 'bonsai'])

/** Where each floor spot sits in the tank (% of the tank). The back corner is smaller (farther away). */
const SPOT_STYLE: Record<'left' | 'center' | 'right' | 'corner' | 'equipment', React.CSSProperties> = {
  equipment: { left: '1%', top: '18%', width: '11%', maxWidth: 70, opacity: 0.95 },
  corner: { left: '24%', bottom: '10%', width: '17%', maxWidth: 110, opacity: 0.9 },
  left: { left: '3%', bottom: '1%', width: '22%', maxWidth: 150 },
  center: { left: '50%', bottom: '6%', width: '19%', maxWidth: 130, transform: 'translateX(-50%)' },
  right: { right: '3%', bottom: '1%', width: '22%', maxWidth: 150 },
}

/**
 * Decorations (migration 0040) drawn over the water: floor items in their
 * fixed spots and the diver, who swims slowly from side to side. When
 * onDiver is given the diver can be tapped (feed every hungry fish).
 */
export function DecorLayer({ decor, onDiver, diverLabel, busy, markersOnly }: {
  decor: TankDecor
  onDiver?: () => void
  diverLabel?: string
  busy?: boolean
  /** the 3D tank draws the decorations itself: keep only invisible markers (for screen readers and tests) */
  markersOnly?: boolean
}) {
  const p = decor.placed
  if (markersOnly)
    return (
      <div className="sr-only" data-testid="decor-layer">
        {(['corner', 'left', 'center', 'right', 'equipment', 'flag'] as const).map((spot) =>
          p[spot] ? (
            <span key={spot} data-testid={`decor-${spot}`} data-item={p[spot]} data-country={spot === 'flag' ? decor.country ?? '' : undefined}>
              {p[spot] === 'kanji_stone' ? decor.best_word : null}
            </span>
          ) : null,
        )}
      </div>
    )
  return (
    <div className="pointer-events-none absolute inset-0" data-testid="decor-layer">
      {(['corner', 'left', 'center', 'right', 'equipment'] as const).map((spot) =>
        p[spot] ? (
          <div
            key={spot}
            className="absolute"
            style={BACK_ITEMS.has(p[spot]!) && spot !== 'center' ? { ...SPOT_STYLE[spot], bottom: '11%', width: '15%', opacity: 0.92 } : SPOT_STYLE[spot]}
            data-testid={`decor-${spot}`}
            data-item={p[spot]}
          >
            <DecorArt k={p[spot]!} word={decor.best_word} />
          </div>
        ) : null,
      )}
      {p.flag && decor.country && (
        <div className="absolute" style={{ right: '9%', bottom: '12%', width: '13%', maxWidth: 90 }} data-testid="decor-flag" data-item={p.flag} data-country={decor.country}>
          <div className="relative" style={{ paddingBottom: '150%' }}>
            <span className="absolute bottom-0 left-0 w-[4%] min-w-[2px] rounded-full bg-gradient-to-r from-[#adb5bd] via-[#f1f3f5] to-[#adb5bd]" style={{ height: '100%' }} />
            <span className="absolute left-[-3%] top-[-3%] h-[7%] w-[10%] rounded-full bg-[#f2c94c]" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={flagUrl(decor.country)} alt="" className="decor-flag absolute left-[4%] top-[3%] h-[42%] w-[92%] object-contain object-left-top" />
          </div>
        </div>
      )}
      {p.diver && <DiverSwimmer onTap={onDiver} label={diverLabel} busy={busy} />}
    </div>
  )
}

function DiverSwimmer({ onTap, label, busy }: { onTap?: () => void; label?: string; busy?: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let x = 0.15
    let dir = 1
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const box = el.current?.parentElement
      if (el.current && box) {
        if (!reduce) {
          x += dir * dt * 0.035
          if (x > 0.82) dir = -1
          if (x < 0.02) dir = 1
        }
        const y = 30 + Math.sin(now / 1800) * 8
        el.current.style.left = `${x * 100}%`
        el.current.style.top = `${y}%`
        el.current.style.setProperty('--face', String(dir))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  const art = (
    <span className="block" style={{ transform: 'scaleX(var(--face, 1))' }}>
      <Diver />
    </span>
  )
  return (
    <div ref={el} className="absolute w-[18%] min-w-[64px] max-w-[110px]" style={{ left: '15%', top: '30%' }} data-testid="decor-diver">
      {onTap ? (
        <button
          type="button"
          onClick={onTap}
          disabled={busy}
          aria-label={label}
          title={label}
          className="pointer-events-auto block w-full rounded-full transition active:scale-90 disabled:opacity-60"
          data-testid="decor-diver-tap"
        >
          {art}
        </button>
      ) : (
        art
      )}
    </div>
  )
}
