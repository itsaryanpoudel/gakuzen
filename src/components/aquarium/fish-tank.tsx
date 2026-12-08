'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fishScale, type Level } from '@/lib/aquarium'
import type { DesignKey } from './fish-model'
import type { Tank3D } from './tank-3d'
import { FishTank2D } from './fish-tank-2d'
import { SpeciesSwimmers } from '@/components/species/aquarium-species'
import type { Species } from '@/lib/species'

export interface TankFish {
  id: number
  word: string
  level: Level
  golden: boolean
  feeds: number
  /** how genki the fish is, 0 (very hungry) to 1 (full and strong); see fishEnergy */
  energy?: number
}

/** A realistic design for each JLPT level; golden catches are always Golden. */
const DESIGN: Record<Level, DesignKey> = { N5: 'mackerel', N4: 'trout', N3: 'sunset', N2: 'snapper', N1: 'koi' }

/**
 * The aquarium water. Shows the realistic 3D tank (tank-3d.ts, loaded only
 * here); while it loads, or on a phone without 3D (WebGL), the simple emoji
 * tank is shown instead. Food (feedKey) and genki speeds work in both.
 */
export function FishTank({
  fish, small, feedKey, children, species,
}: {
  fish: TankFish[]
  small?: boolean
  feedKey?: number
  children?: ReactNode
  /** event creatures (migration 0035), drawn on top of the water */
  species?: { id: number; species: Species; feeds: number }[]
}) {
  const host = useRef<HTMLDivElement>(null)
  const tank = useRef<Tank3D | null>(null)
  const [mode, setMode] = useState<'loading' | '3d' | '2d'>('loading')
  const fishRef = useRef(fish)
  fishRef.current = fish

  const list = (f: TankFish[]) =>
    f.map((x) => ({ id: x.id, word: x.word, design: x.golden ? ('golden' as const) : DESIGN[x.level], golden: x.golden, scale: fishScale(x.feeds), energy: x.energy ?? 0.6 }))

  useEffect(() => {
    let cancelled = false
    import('./tank-3d')
      .then(({ Tank3D }) => {
        if (cancelled || !host.current) return
        try {
          tank.current = new Tank3D(host.current, { small })
          tank.current.setFish(list(fishRef.current))
          setMode('3d')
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

  const creatures = species?.length ? <SpeciesSwimmers list={species} small={small} /> : null
  if (mode === '2d')
    return (
      <FishTank2D fish={fish} small={small} feedKey={feedKey}>
        {creatures}
        {children}
      </FishTank2D>
    )
  const h = small ? 'h-44' : 'h-60 sm:h-80'
  return (
    <div
      className={`relative ${h} overflow-hidden rounded-2xl bg-gradient-to-b from-[#7fd3e0] via-[#1f9bb3] to-[#073f52] shadow-inner ring-1 ring-[#0B7285]/30`}
      data-testid="fish-tank"
      data-mode={mode}
    >
      <div ref={host} className="absolute inset-0" />
      {creatures}
      {children && <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">{children}</div>}
    </div>
  )
}
