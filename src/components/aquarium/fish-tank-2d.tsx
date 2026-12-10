'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FISH_EMOJI, fishScale, fishSeed } from '@/lib/aquarium'
import type { TankFish } from './fish-tank'

/** Food: tiny hiragana that fall into the water when a fish is fed. */
const KANA = 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
const BUBBLES = [8, 23, 41, 62, 77, 90]

// fish stay between these depths (% of the tank) so they are never cut off
const TOP = 22
const BOTTOM = 70

interface Swimmer { x: number; y: number; tx: number; ty: number; face: 1 | -1; gulp: number; rest: number }
interface Food { id: number; x: number; y: number; kana: string; landed: number }

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * The simple (emoji) water, used only when the phone cannot show 3D (no
 * WebGL). Every fish swims on its own: genki fish (lots of time left,
 * many feeds) dart around fast, hungry fish drift slowly. When food falls
 * in (feedKey changes), the fish turn and race to the nearest hiragana and
 * eat it. Positions are in % of the tank. With "reduce motion" on the fish
 * stay still and the food is not shown moving.
 */
export function FishTank2D({ fish, small, feedKey, children, theme, full }: {
  fish: TankFish[]; small?: boolean; feedKey?: number; children?: ReactNode
  /** full-screen view: fill the box */
  full?: boolean
  /** decorations (migration 0040): background colours and sand colour */
  theme?: { bg?: { top: string; mid: string; bottom: string }; sand?: string }
}) {
  const h = full ? 'h-full !rounded-none' : small ? 'h-40' : 'h-56 sm:h-72'
  const fishEls = useRef(new Map<number, HTMLDivElement>())
  const faceEls = useRef(new Map<number, HTMLSpanElement>())
  const foodEls = useRef(new Map<number, HTMLSpanElement>())
  const swimmers = useRef(new Map<number, Swimmer>())
  const food = useRef<Food[]>([])
  const fishRef = useRef(fish)
  fishRef.current = fish
  const [foodList, setFoodList] = useState<Food[]>([])
  const [calm, setCalm] = useState(false)

  // start places (always the same for a fish)
  function swimmer(f: TankFish): Swimmer {
    let s = swimmers.current.get(f.id)
    if (!s) {
      const r = fishSeed(f.id)
      const y = TOP + r * (BOTTOM - TOP)
      s = { x: 10 + r * 75, y, tx: 8 + r * 75, ty: y, face: r > 0.5 ? 1 : -1, gulp: 0, rest: 0 }
      swimmers.current.set(f.id, s)
    }
    return s
  }

  // drop food
  useEffect(() => {
    if (!feedKey) return
    const n = 7
    const items: Food[] = Array.from({ length: n }, (_, i) => ({
      id: feedKey * 100 + i,
      x: 12 + ((i + 0.5) / n) * 76 + (fishSeed(feedKey + i) - 0.5) * 8,
      y: -4 - fishSeed(feedKey * 3 + i) * 10,
      kana: KANA[Math.floor(fishSeed(feedKey * 7 + i) * KANA.length)],
      landed: 0,
    }))
    food.current = [...food.current, ...items]
    setFoodList(food.current)
  }, [feedKey])

  useEffect(() => {
    const still = reducedMotion()
    setCalm(still)
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      let eaten = false
      // food sinks, then rests on the sand for a few seconds
      for (const f of food.current) {
        if (f.y < 86) f.y += 11 * dt
        else f.landed += dt
      }
      const before = food.current.length
      food.current = food.current.filter((f) => f.landed < 6)
      if (food.current.length !== before) eaten = true

      for (const f of fishRef.current) {
        const s = swimmer(f)
        const e = f.energy ?? 0.6
        let speed = 1.5 + e * 5 // % of the tank per second (calm, Dec 2026)
        // hunt the nearest food
        let target: Food | null = null
        let best = Infinity
        for (const it of food.current) {
          if (it.y < 2) continue
          const d = Math.hypot(it.x - s.x, it.y - s.y)
          if (d < best) {
            best = d
            target = it
          }
        }
        if (target) {
          s.tx = target.x
          s.ty = Math.max(TOP, Math.min(BOTTOM + 14, target.y))
          speed *= 1.9
          if (Math.hypot(target.x - s.x, target.y - s.y) < 6) {
            food.current = food.current.filter((it) => it !== target)
            s.gulp = 0.35
            eaten = true
          }
        } else if (Math.hypot(s.tx - s.x, s.ty - s.y) < 2) {
          // pick a new spot; tired fish rest longer
          s.rest -= dt
          if (s.rest <= 0) {
            const r = Math.random()
            // drift to a nearby spot, then hover a while (calm, Dec 2026)
            const far = Math.random() < 0.6
            s.tx = far ? 6 + Math.random() * 88 : Math.max(6, Math.min(94, s.x + (Math.random() - 0.5) * 40))
            s.ty = far ? TOP + Math.random() * (BOTTOM - TOP) : Math.max(TOP, Math.min(BOTTOM, s.y + (Math.random() - 0.5) * 24))
            s.rest = 1.2 + r * (2.5 + (1 - e) * 3)
          }
        }
        const dx = s.tx - s.x
        const dy = s.ty - s.y
        const dist = Math.hypot(dx, dy)
        if (dist > 0.3) {
          const move = Math.min(dist, speed * dt)
          s.x += (dx / dist) * move
          s.y += (dy / dist) * move * 0.8
          if (Math.abs(dx) > 0.5) s.face = dx > 0 ? 1 : -1
        }
        s.gulp = Math.max(0, s.gulp - dt)
        const el = fishEls.current.get(f.id)
        if (el) {
          el.style.left = `${s.x}%`
          el.style.top = `${s.y}%`
        }
        const face = faceEls.current.get(f.id)
        // the emoji looks left, so swimming right = mirrored
        if (face) face.style.transform = `scaleX(${s.face === 1 ? -1 : 1}) scale(${1 + s.gulp * 0.6})`
      }
      for (const it of food.current) {
        const el = foodEls.current.get(it.id)
        if (el) {
          el.style.top = `${it.y}%`
          el.style.opacity = it.y < 0 ? '0' : String(Math.max(0, 1 - Math.max(0, it.landed - 4) / 2))
        }
      }
      if (eaten) setFoodList([...food.current])
      raf = requestAnimationFrame(step)
    }
    if (still) {
      for (const f of fishRef.current) swimmer(f)
      food.current = []
      setFoodList([])
      return
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      className={`relative ${h} overflow-hidden rounded-2xl bg-gradient-to-b from-[#99E9F2] via-[#3BC9DB] to-[#0B7285] shadow-inner ring-1 ring-[#0B7285]/30`}
      style={theme?.bg ? { backgroundImage: `linear-gradient(to bottom, ${theme.bg.top}, ${theme.bg.mid}, ${theme.bg.bottom})` } : undefined}
      data-testid="fish-tank"
    >
      {/* light rays + sand + plants */}
      <span className="pointer-events-none absolute -top-10 left-1/4 h-64 w-16 rotate-12 bg-white/15 blur-md" aria-hidden />
      <span className="pointer-events-none absolute -top-10 left-2/3 h-64 w-10 -rotate-12 bg-white/10 blur-md" aria-hidden />
      <span
        className="pointer-events-none absolute inset-x-0 bottom-0 h-6 rounded-b-2xl bg-gradient-to-t from-[#E9C46A] to-[#F4E1A6]/0"
        style={theme?.sand ? { backgroundImage: `linear-gradient(to top, ${theme.sand}, transparent)` } : undefined}
        aria-hidden
      />
      <span className="pointer-events-none absolute bottom-1 left-3 text-2xl motion-safe:animate-bob" aria-hidden>🌿</span>
      <span className="pointer-events-none absolute bottom-1 right-6 text-xl" aria-hidden>🪸</span>
      <span className="pointer-events-none absolute bottom-0 left-1/2 text-lg" aria-hidden>🐚</span>
      {BUBBLES.map((left, i) => (
        <span
          key={left}
          className="pointer-events-none absolute bottom-2 h-2 w-2 rounded-full border border-white/70 opacity-0 motion-safe:animate-bubble"
          style={{ left: `${left}%`, animationDelay: `${i * 0.8}s` }}
          aria-hidden
        />
      ))}

      {!calm &&
        foodList.map((it) => (
          <span
            key={it.id}
            ref={(el) => {
              if (el) foodEls.current.set(it.id, el)
              else foodEls.current.delete(it.id)
            }}
            className="pointer-events-none absolute -translate-x-1/2 text-[11px] font-bold leading-none text-[#7A3E00] drop-shadow-[0_1px_0_rgba(255,255,255,0.8)]"
            style={{ left: `${it.x}%`, top: `${it.y}%`, opacity: 0 }}
            lang="ja"
            aria-hidden
            data-testid="aq-food"
          >
            {it.kana}
          </span>
        ))}

      {fish.map((f) => {
        const s = swimmer(f)
        const size = (small ? 0.8 : 1.05) * fishScale(f.feeds)
        const e = f.energy ?? 0.6
        return (
          <div
            key={f.id}
            ref={(el) => {
              if (el) fishEls.current.set(f.id, el)
              else fishEls.current.delete(f.id)
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
            data-testid={`tank-fish-${f.id}`}
            data-energy={e.toFixed(2)}
          >
            <div className="flex flex-col items-center motion-safe:animate-bob" style={{ animationDuration: `${(3.2 - e * 2).toFixed(1)}s` }}>
              <span
                ref={(el) => {
                  if (el) faceEls.current.set(f.id, el)
                  else faceEls.current.delete(f.id)
                }}
                className={`block leading-none ${f.golden ? 'drop-shadow-[0_0_8px_rgba(255,212,59,0.95)]' : 'drop-shadow'} ${e < 0.25 ? 'opacity-75 saturate-50' : ''}`}
                style={{ fontSize: `${size}rem`, transform: `scaleX(${s.face === 1 ? -1 : 1})` }}
                aria-hidden
              >
                {FISH_EMOJI[f.level]}
              </span>
              <span
                className={`mt-0.5 whitespace-nowrap rounded-full px-1.5 text-[10px] font-bold leading-4 ${f.golden ? 'bg-[#FFD43B] text-ink' : 'bg-white/80 text-ink'}`}
                lang="ja"
              >
                {f.golden && '✨'}
                {f.word}
              </span>
            </div>
          </div>
        )
      })}
      {children}
    </div>
  )
}
