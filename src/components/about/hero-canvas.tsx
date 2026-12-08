'use client'

import { useEffect, useRef } from 'react'

/**
 * Hosts the 3D hero scene (three.js is loaded after the page text, so the
 * page stays fast). Runs only while on screen and the tab is visible; with
 * "reduce motion" it draws one still picture. Without WebGL the CSS sky
 * behind it simply stays.
 */
export function HeroCanvas() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let scene: import('./hero-scene').HeroScene | null = null
    let io: IntersectionObserver | null = null
    let visible = true
    let cancelled = false
    const onVis = () => {
      if (!scene) return
      if (document.visibilityState === 'visible' && visible) scene.start()
      else scene.stop()
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // wait for the browser to be idle so the text and buttons come first
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200))
    idle(() => {
      import('./hero-scene')
        .then(({ HeroScene }) => {
          if (cancelled || !host.current) return
          try {
            scene = new HeroScene(host.current, { still })
          } catch {
            return // no WebGL: the sky gradient stays
          }
          host.current.dataset.ready = '1'
          io = new IntersectionObserver(([e]) => {
            visible = e.isIntersecting
            onVis()
          })
          io.observe(host.current)
          document.addEventListener('visibilitychange', onVis)
          onVis()
        })
        .catch(() => {})
    })
    return () => {
      cancelled = true
      io?.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      scene?.dispose()
    }
  }, [])

  return <div ref={host} className="about-hero-canvas absolute inset-0" data-testid="about-hero-3d" />
}
