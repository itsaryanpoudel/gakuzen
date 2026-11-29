'use client'

import { useEffect, useRef, useState } from 'react'

/** A number that counts up from 0 when it first appears (instant with "reduce motion"). */
export function CountUp({ value, decimals = 0, suffix = '', duration = 800 }: { value: number; decimals?: number; suffix?: string; duration?: number }) {
  const [shown, setShown] = useState(value)
  const started = useRef(false)
  useEffect(() => {
    if (started.current) {
      setShown(value)
      return
    }
    started.current = true
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || value === 0) {
      setShown(value)
      return
    }
    let frame = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration)
      const eased = 1 - Math.pow(1 - k, 3)
      setShown(value * eased)
      if (k < 1) frame = requestAnimationFrame(tick)
    }
    setShown(0)
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  return (
    <span className="tabular-nums">
      {shown.toFixed(decimals)}
      {suffix}
    </span>
  )
}
