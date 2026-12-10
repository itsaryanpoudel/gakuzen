'use client'

import { useEffect, useState } from 'react'
import { findTarget } from '@/lib/tours'

/** Remembers on this phone that the aquarium guide was finished or skipped. */
const KEY = 'gz-guide-aquarium'

export function guideOff(): boolean {
  try {
    return !!window.localStorage.getItem(KEY)
  } catch {
    return false
  }
}

export function setGuideOff(how: 'skip' | 'done') {
  try {
    window.localStorage.setItem(KEY, how)
  } catch {
    // private mode: the guide simply shows again next time
  }
}

export type GuideLabels = { skip: string; done: string; stepOf: string; next?: string }

type Box = { top: number; left: number; width: number; height: number }

/**
 * A guided arrow (Dec 2026): dims the screen, puts a glowing frame around the
 * button with `data-testid={target}`, and shows a speech bubble with an arrow
 * pointing at it. Taps go straight through to the page, so the player just
 * taps the glowing button. "Skip" turns the guide off on this phone.
 */
export function GuideSpot({
  target,
  text,
  step,
  total,
  labels: L,
  onSkip,
  onDone,
  onNext,
  centerIfMissing = false,
}: {
  target: string
  text: string
  step: number
  total: number
  labels: GuideLabels
  onSkip: () => void
  /** last step only: shows a "Got it" button */
  onDone?: () => void
  /** shows a "Next" button (feature tours) */
  onNext?: () => void
  /** feature tours: if the button is not on the page, show the bubble in the middle */
  centerIfMissing?: boolean
}) {
  const [box, setBox] = useState<Box | null>(null)
  // the button is not on this page (e.g. no fish yet): after a moment the bubble shows in the middle
  const [missing, setMissing] = useState(false)
  const [vw, setVw] = useState(390)
  const [vh, setVh] = useState(844)

  useEffect(() => {
    let scrolled = false
    setMissing(false)
    const late = window.setTimeout(() => setMissing(true), 1500)
    const find = () => {
      const el = findTarget(target)
      setVw(window.innerWidth)
      setVh(window.innerHeight)
      if (!el) return setBox(null)
      if (!scrolled) {
        scrolled = true
        el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
      const r = el.getBoundingClientRect()
      setBox((b) =>
        b && b.top === r.top && b.left === r.left && b.width === r.width && b.height === r.height
          ? b
          : { top: r.top, left: r.left, width: r.width, height: r.height },
      )
    }
    find()
    // follows the button while the page scrolls, resizes or animates
    const id = window.setInterval(find, 200)
    window.addEventListener('scroll', find, true)
    window.addEventListener('resize', find)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(late)
      window.removeEventListener('scroll', find, true)
      window.removeEventListener('resize', find)
    }
  }, [target])

  const bubbleW = Math.min(320, vw - 32)
  const bubble = (
    <div className="rounded-2xl bg-white p-3.5 text-ink shadow-2xl ring-2 ring-[#FFD43B]" role="status" aria-live="polite">
      <p className="text-[11px] font-bold uppercase tracking-wide text-[#E67700]">
        {L.stepOf.replace('{n}', String(step)).replace('{t}', String(total))}
      </p>
      <p className="mt-1 text-sm font-semibold leading-snug" data-testid="guide-text">
        {text}
      </p>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <button type="button" onClick={onSkip} className="rounded-lg px-2 py-1 text-xs font-semibold text-ink/50 hover:text-ink" data-testid="guide-skip">
          {L.skip}
        </button>
        {(onDone || onNext) && (
          <button
            type="button"
            onClick={onDone ?? onNext}
            className="rounded-xl bg-[#FAB005] px-4 py-1.5 text-sm font-bold text-[#3D2600] active:scale-95"
            data-testid={onDone ? 'guide-done' : 'guide-next'}
          >
            {onDone ? L.done : L.next ?? '→'}
          </button>
        )}
      </div>
    </div>
  )

  if (!box) {
    if (!missing || !centerIfMissing) return null
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,23,42,0.55)] p-4" data-testid="guide" data-step={step} data-missing="1">
        <div style={{ width: bubbleW }}>{bubble}</div>
      </div>
    )
  }
  const pad = 6
  const below = box.top + box.height / 2 < vh / 2
  const centre = box.left + box.width / 2
  const left = Math.max(16, Math.min(vw - 16 - bubbleW, centre - bubbleW / 2))
  const arrowLeft = Math.max(16, Math.min(bubbleW - 40, centre - left - 12))

  return (
    <div className="pointer-events-none fixed inset-0 z-[70]" data-testid="guide" data-step={step}>
      <div
        className="gzd-guide absolute rounded-2xl ring-4 ring-[#FFD43B]"
        style={{
          top: box.top - pad,
          left: box.left - pad,
          width: box.width + pad * 2,
          height: box.height + pad * 2,
          boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.55)',
        }}
      />
      <div
        className="pointer-events-auto absolute"
        style={
          below
            ? { top: box.top + box.height + pad + 8, left, width: bubbleW }
            : { bottom: vh - box.top + pad + 8, left, width: bubbleW }
        }
      >
        {below && <GuideArrow up left={arrowLeft} />}
        {bubble}
        {!below && <GuideArrow left={arrowLeft} />}
      </div>
    </div>
  )
}

function GuideArrow({ up = false, left }: { up?: boolean; left: number }) {
  return (
    <div className="gzd-guide-arrow w-6" style={{ marginLeft: left }}>
      <svg className="block" style={{ transform: up ? 'rotate(180deg)' : undefined }} width="24" height="16" viewBox="0 0 24 16" aria-hidden>
        <path d="M0 0h24L12 16z" fill="#FFD43B" />
      </svg>
    </div>
  )
}
