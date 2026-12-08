'use client'

import { useEffect, useState } from 'react'

/** A number that counts up from 0 when Home opens (shows the real number at once for "reduce motion"). */
export function CountUp({ value, ms = 1100, locale }: { value: number; ms?: number; locale?: string }) {
  const [shown, setShown] = useState(value)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || value <= 0) return
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    setShown(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return <span suppressHydrationWarning>{shown.toLocaleString(locale)}</span>
}
