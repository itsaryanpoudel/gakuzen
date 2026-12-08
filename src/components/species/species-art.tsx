'use client'

import type { Species } from '@/lib/species'

/**
 * One species picture that moves the way its kind moves (fish wiggle, eels
 * slither, crabs step, jellies pulse, gliders tilt, shells shine, gadgets
 * float). The pictures face left; `flip` turns them to face right.
 */
export function SpeciesArt({
  s, flip = false, className = 'h-16 w-16', still = false,
}: {
  s: Pick<Species, 'image' | 'kind' | 'rarity'>
  flip?: boolean
  className?: string
  /** no movement (lists) */
  still?: boolean
}) {
  return (
    <span className={`relative inline-block ${className}`} style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      {s.rarity === 'legendary' && <span className="sp-aura pointer-events-none absolute inset-[-18%] rounded-full" aria-hidden />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={s.image} alt="" draggable={false} className={`relative h-full w-full select-none object-contain ${still ? '' : `sp-k-${s.kind}`}`} />
    </span>
  )
}
