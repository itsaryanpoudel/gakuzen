'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { GuideSpot } from '@/components/guide-spot'
import { makeT, type Lang } from '@/lib/i18n'
import { TOURS, findTarget, isTour, type Tour } from '@/lib/tours'

/**
 * Runs a feature tour when the page address has `?tour=<name>` (opened from a
 * "What's new" announcement). Mounted once in the root layout.
 */
export function FeatureTour({ lang }: { lang: Lang }) {
  const t = useMemo(() => makeT(lang), [lang])
  const path = usePathname()
  const params = useSearchParams()
  const router = useRouter()
  const name = params.get('tour')
  const tour: Tour | null = isTour(name) && TOURS[name].path === path ? TOURS[name] : null
  const [i, setI] = useState(0)

  useEffect(() => setI(0), [name, path])

  // a "tap" step moves on by itself once the next step's button appears
  const step = tour?.steps[i]
  const nextTarget = tour?.steps[i + 1]?.target
  useEffect(() => {
    if (!step?.tap || !nextTarget) return
    const id = window.setInterval(() => {
      if (findTarget(nextTarget)) setI((n) => n + 1)
    }, 250)
    return () => window.clearInterval(id)
  }, [step, nextTarget])

  if (!tour || !step) return null
  const end = () => router.replace(path, { scroll: false })
  const last = i === tour.steps.length - 1
  return (
    <GuideSpot
      key={`${name}-${i}`}
      target={step.target}
      text={t(step.text)}
      step={i + 1}
      total={tour.steps.length}
      labels={{ skip: t('guide.skip'), done: t('guide.done'), next: t('tour.next'), stepOf: t('guide.stepOf', { n: '{n}', t: '{t}' }) }}
      onSkip={end}
      onDone={last ? end : undefined}
      onNext={!last && !step.tap ? () => setI(i + 1) : undefined}
      centerIfMissing
    />
  )
}
