'use client'

import { useEffect, useRef, useState } from 'react'

/** Finger travel (px) needed before letting go reloads the page: a deliberate, "hard" pull. */
const PULL_NEEDED = 160
/** How far the arrow follows the finger (it moves at half the finger's speed). */
const MAX_SHOW = 110

/** True if the finger started inside a box that is itself scrolled down (then the box scrolls, not the page). */
function insideScrolledBox(el: EventTarget | null): boolean {
  for (let n = el instanceof Element ? el : null; n && n !== document.body; n = n.parentElement) {
    if (n.scrollTop > 0) return true
  }
  return false
}

/**
 * Pull down hard at the top of any page → the page reloads (owner, Dec 2026:
 * simple, everywhere). A round arrow follows the finger and turns blue when
 * the pull is far enough. If the page is a little way down, the same swipe
 * first scrolls it to the top. Phones and tablets (touch) only.
 */
export function PullToRefresh() {
  const [pull, setPull] = useState(0) // finger travel, px
  const [reloading, setReloading] = useState(false)
  const start = useRef<{ y: number; x: number; armed: boolean } | null>(null)
  const pullRef = useRef(0)

  useEffect(() => {
    const reset = () => {
      start.current = null
      pullRef.current = 0
      setPull(0)
    }
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || insideScrolledBox(e.target)) return
      // not inside a game where swiping is part of playing (Kanji Fishing)
      if (e.target instanceof Element && e.target.closest('[data-no-pull]')) return
      // the pull starts once the page is at the very top (if it isn't yet, the finger scrolls it there first)
      start.current = { y: e.touches[0].clientY, x: e.touches[0].clientX, armed: window.scrollY <= 0 }
    }
    const onMove = (e: TouchEvent) => {
      const s = start.current
      if (!s) return
      if (e.touches.length !== 1) return reset() // two fingers: zooming, not pulling
      const y = e.touches[0].clientY
      if (!s.armed) {
        if (window.scrollY <= 0 && y > s.y) {
          s.armed = true
          s.y = y
          s.x = e.touches[0].clientX
        }
        return // normal scrolling
      }
      const dy = y - s.y
      const dx = Math.abs(e.touches[0].clientX - s.x)
      // pushed back up, page scrolled, or a sideways swipe: not a pull
      if (dy <= 0 || window.scrollY > 0 || (!pullRef.current && dx > dy)) {
        reset()
        return
      }
      e.preventDefault() // the page doesn't bounce while pulling (and the browser's own pull doesn't run twice)
      pullRef.current = dy
      setPull(dy)
    }
    const onEnd = () => {
      if (!start.current) return
      const enough = start.current.armed && pullRef.current >= PULL_NEEDED
      reset()
      if (enough) {
        setReloading(true)
        window.location.reload()
      }
    }
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', reset)
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', reset)
    }
  }, [])

  if (!pull && !reloading) return null
  const ready = reloading || pull >= PULL_NEEDED
  const shown = reloading ? 64 : Math.min(pull / 2, MAX_SHOW)
  const progress = Math.min(pull / PULL_NEEDED, 1)
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center"
      style={{ transform: `translateY(${shown - 44}px)`, transition: pull ? 'none' : 'transform 0.2s ease-out' }}
      aria-hidden
      data-testid="pull-refresh"
      data-ready={ready ? '1' : '0'}
    >
      <span
        className={`flex h-11 w-11 items-center justify-center rounded-full shadow-lg ring-1 transition-colors ${
          ready ? 'bg-indigo text-white ring-indigo' : 'bg-white text-indigo ring-sand'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className={`h-6 w-6 ${reloading ? 'animate-spin' : ''}`}
          style={reloading ? undefined : { transform: `rotate(${progress * 270}deg)`, opacity: 0.35 + progress * 0.65 }}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 12a8 8 0 1 1-2.34-5.66" />
          <path d="M20 4v5h-5" />
        </svg>
      </span>
    </div>
  )
}
