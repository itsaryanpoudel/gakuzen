'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { LoadingScreen } from './loading-screen'
import type { Lang } from '@/lib/i18n'

/**
 * Instant feedback for every link click: a thin bar at the top of the page
 * starts moving immediately, and if the page takes longer than half a
 * second the loading screen appears (bouncing logo, sakura petals,
 * "Loading", a word to learn — components/loading-screen.tsx) over the page,
 * under the header and tab bar. Both disappear as soon as the new page is shown.
 */
export function NavigationProgress({ lang, title, learn }: { lang: Lang; title: string; learn: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [state, setState] = useState<'idle' | 'loading' | 'slow' | 'done'>('idle')
  const timers = useRef<number[]>([])

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  // New page shown -> finish.
  useEffect(() => {
    clearTimers()
    setState((s) => (s === 'idle' ? s : 'done'))
    const t = window.setTimeout(() => setState('idle'), 300)
    return () => window.clearTimeout(t)
  }, [pathname, searchParams])

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || !a.href || a.target === '_blank' || a.hasAttribute('download')) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname && url.search === window.location.search) return
      clearTimers()
      setState('loading')
      timers.current.push(window.setTimeout(() => setState((s) => (s === 'loading' ? 'slow' : s)), 500))
      // Never leave the indicator stuck (e.g. if navigation fails).
      timers.current.push(window.setTimeout(() => setState('idle'), 15000))
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  if (state === 'idle') return null
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5">
        <div
          className={`h-full bg-indigo transition-all ease-out ${
            state === 'done' ? 'w-full opacity-0 duration-300' : state === 'slow' ? 'w-4/5 duration-[4000ms]' : 'w-1/3 duration-500'
          }`}
        />
      </div>
      {state === 'slow' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-paper/95 backdrop-blur-sm" data-testid="loading-overlay">
          <LoadingScreen lang={lang} title={title} learn={learn} instant />
        </div>
      )}
    </>
  )
}
