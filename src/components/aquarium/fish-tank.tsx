'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fishScale, type Level } from '@/lib/aquarium'
import type { DesignKey } from './fish-model'
import type { Tank3D } from './tank-3d'
import { FishTank2D } from './fish-tank-2d'
import { SpeciesSwimmers } from '@/components/species/aquarium-species'
import type { Species } from '@/lib/species'
import type { TankDecor } from '@/lib/decor'
import { DecorLayer } from './decor-layer'
import { BG_THEMES, SAND_COLORS } from './decor-art'
import { LANGS, makeT, type Lang } from '@/lib/i18n'

export interface TankFish {
  id: number
  word: string
  level: Level
  golden: boolean
  feeds: number
  /** how genki the fish is, 0 (very hungry) to 1 (full and strong); see fishEnergy */
  energy?: number
  /** thermometer: hours left, shown above the fish */
  hoursLeft?: number
}

/** A realistic design for each JLPT level; golden catches are always Golden. */
const DESIGN: Record<Level, DesignKey> = { N5: 'mackerel', N4: 'trout', N3: 'sunset', N2: 'snapper', N1: 'koi' }

/**
 * The aquarium water. Shows the realistic 3D tank (tank-3d.ts, loaded only
 * here); while it loads, or on a phone without 3D (WebGL), the simple emoji
 * tank is shown instead. Food (feedKey) and genki speeds work in both.
 */
export function FishTank({
  fish, small, feedKey, children, species, decor, onDiver, diverLabel, diverBusy,
}: {
  fish: TankFish[]
  small?: boolean
  feedKey?: number
  children?: ReactNode
  /** event creatures (migration 0035), drawn on top of the water */
  species?: { id: number; species: Species; feeds: number }[]
  /** decorations (migration 0040) */
  decor?: TankDecor | null
  /** tap the diver: feed every hungry fish (my own tank only) */
  onDiver?: () => void
  diverLabel?: string
  diverBusy?: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const tank = useRef<Tank3D | null>(null)
  const [mode, setMode] = useState<'loading' | '3d' | '2d'>('loading')
  const [ready, setReady] = useState(0)
  const [full, setFull] = useState(false)
  const [fullLabel, setFullLabel] = useState({ open: 'Full screen', back: 'Back' })
  useEffect(() => {
    const l = document.documentElement.lang
    const lang: Lang = (LANGS as readonly string[]).includes(l) ? (l as Lang) : 'en'
    try {
      const t = makeT(lang)
      setFullLabel({ open: t('aq.fullOpen'), back: t('aq.fullBack') })
    } catch {
      // unknown language: keep English
    }
  }, [])
  const fishRef = useRef(fish)
  fishRef.current = fish

  const list = (f: TankFish[]) =>
    f.map((x) => ({ id: x.id, word: x.word, design: x.golden ? ('golden' as const) : DESIGN[x.level], golden: x.golden, scale: fishScale(x.feeds), energy: x.energy ?? 0.6, hours: x.hoursLeft }))

  useEffect(() => {
    let cancelled = false
    import('./tank-3d')
      .then(({ Tank3D }) => {
        if (cancelled || !host.current) return
        try {
          tank.current = new Tank3D(host.current, { small })
          tank.current.setFish(list(fishRef.current))
          setMode('3d')
          setReady((n) => n + 1)
        } catch {
          setMode('2d')
        }
      })
      .catch(() => !cancelled && setMode('2d'))
    return () => {
      cancelled = true
      tank.current?.dispose()
      tank.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    tank.current?.setFish(list(fish))
  })

  useEffect(() => {
    if (feedKey) tank.current?.drop(feedKey)
  }, [feedKey])

  // background picture + sand colour (decorations)
  const bgKey = decor?.placed.background ?? null
  const sandKey = decor?.placed.sand ?? null
  useEffect(() => {
    const bg = bgKey && BG_THEMES[bgKey] ? { ...BG_THEMES[bgKey], key: bgKey } : null
    tank.current?.setTheme(bg, (sandKey && SAND_COLORS[sandKey]) || null)
  }, [bgKey, sandKey, ready])

  // floor decorations + diver as 3D objects (the tap is read from a ref so it is always current)
  const diverRef = useRef(onDiver)
  diverRef.current = onDiver
  const placedKey = JSON.stringify(decor?.placed ?? {})
  useEffect(() => {
    tank.current?.setDecor(
      decor ? { placed: decor.placed, word: decor.best_word, country: decor.country ?? null, onDiver: onDiver ? () => diverRef.current?.() : null, diverLabel, busy: diverBusy } : null,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placedKey, decor?.best_word, decor?.country, !!onDiver, diverLabel, diverBusy, ready])

  const decorLayer = decor ? (
    <DecorLayer decor={decor} onDiver={onDiver} diverLabel={diverLabel} busy={diverBusy} markersOnly={mode !== '2d'} />
  ) : null
  const creatures = species?.length ? <SpeciesSwimmers list={species} small={small} /> : null
  const tankEl =
    mode === '2d' ? (
      <FishTank2D
        fish={fish}
        small={small}
        full={full}
        feedKey={feedKey}
        theme={{ bg: bgKey ? BG_THEMES[bgKey] : undefined, sand: sandKey ? SAND_COLORS[sandKey] : undefined }}
      >
        {decorLayer}
        {creatures}
        {children}
      </FishTank2D>
    ) : (
      <div
        className={`relative ${full ? 'h-full' : small ? 'h-44' : 'h-60 sm:h-80'} overflow-hidden ${full ? '' : 'rounded-2xl'} bg-gradient-to-b from-[#2f8c99] via-[#0f5865] to-[#03161c] shadow-inner ring-1 ring-[#0B7285]/30`}
        data-testid="fish-tank"
        data-mode={mode}
      >
        <div ref={host} className="absolute inset-0" />
        {decorLayer}
        {creatures}
        {children && <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">{children}</div>}
      </div>
    )

  return (
    <FullScreenBox full={full} setFull={setFull} label={fullLabel}>
      {tankEl}
    </FullScreenBox>
  )
}

/**
 * Tap the tank to see it full screen (Dec 2026). On a phone held upright the
 * tank is turned sideways (landscape) so it fills the screen; "← Back" (or
 * Esc) closes it. Taps on buttons inside the tank (the diver) still work.
 */
function FullScreenBox({ full, setFull, label, children }: {
  full: boolean
  setFull: (v: boolean) => void
  label: { open: string; back: string }
  children: ReactNode
}) {
  const [size, setSize] = useState({ w: 390, h: 844 })
  useEffect(() => {
    if (!full) return
    const fit = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    fit()
    window.addEventListener('resize', fit)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false)
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [full, setFull])

  const open = (e: React.MouseEvent) => {
    if (full || (e.target as HTMLElement).closest('button, a, input, [role="dialog"]')) return
    setFull(true)
  }
  const portrait = size.h > size.w
  return (
    <div
      className={full ? 'fixed inset-0 z-[90] bg-black' : 'relative cursor-zoom-in'}
      onClick={open}
      data-testid="tank-box"
      data-full={full ? '1' : '0'}
      role={full ? 'dialog' : undefined}
      aria-modal={full ? true : undefined}
    >
      <div
        style={
          full
            ? portrait
              ? { position: 'absolute', width: size.h, height: size.w, top: '50%', left: '50%', transform: 'translate(-50%, -50%) rotate(90deg)' }
              : { position: 'absolute', inset: 0 }
            : undefined
        }
        data-testid="tank-rotor"
        data-rotated={full && portrait ? '1' : '0'}
      >
        {children}
        {full ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setFull(false)
            }}
            className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-ink shadow-lg ring-1 ring-black/10 backdrop-blur active:scale-95"
            data-testid="tank-back"
          >
            ← {label.back}
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setFull(true)
            }}
            className="absolute bottom-2 right-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm transition hover:bg-black/50 active:scale-90"
            aria-label={label.open}
            title={label.open}
            data-testid="tank-full"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
