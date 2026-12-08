'use client'

import { useEffect, useState } from 'react'

/**
 * Scroll effects for the About page: [data-reveal] blocks fade up when they
 * come into view and [data-count] numbers count up. The page is fully
 * readable without this (search engines, no JavaScript): the hiding only
 * starts once this runs.
 */
export function AboutMotion() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    root.classList.add('about-js')
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
    const nums = Array.from(document.querySelectorAll<HTMLElement>('[data-count]'))
    const count = (el: HTMLElement) => {
      const to = Number(el.dataset.count)
      const suffix = el.dataset.suffix ?? ''
      const t0 = performance.now()
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 1200)
        const v = Math.round(to * (1 - Math.pow(1 - k, 3)))
        el.textContent = v.toLocaleString('en-US') + suffix
        if (k < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const el = e.target as HTMLElement
          el.classList.add('is-in')
          if (el.dataset.count) count(el)
          io.unobserve(el)
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    )
    els.forEach((el) => io.observe(el))
    nums.forEach((el) => io.observe(el))
    return () => {
      io.disconnect()
      root.classList.remove('about-js')
    }
  }, [])
  return null
}

/** "Create free account" bar at the bottom: shows once the top buttons have scrolled away, hides at the final call to action. */
export function StickyCta({ children }: { children: React.ReactNode }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const hero = document.getElementById('about-hero')
    const end = document.getElementById('about-join')
    let atEnd = false
    let raf = 0
    // shows once the top buttons have scrolled away (60 % past the top part)
    const update = () => {
      raf = 0
      const past = hero ? window.scrollY > hero.offsetHeight * 0.6 : false
      setShow(past && !atEnd)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    const io = new IntersectionObserver(([e]) => {
      atEnd = e.isIntersecting
      update()
    })
    if (end) io.observe(end)
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => {
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-all duration-300 ${
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
      }`}
      data-testid="about-sticky-cta"
      data-show={show ? '1' : '0'}
      aria-hidden={!show}
    >
      <div className="mx-auto flex max-w-xl items-center gap-2 rounded-2xl bg-ink/90 p-2 pl-4 text-white shadow-2xl backdrop-blur">{children}</div>
    </div>
  )
}
