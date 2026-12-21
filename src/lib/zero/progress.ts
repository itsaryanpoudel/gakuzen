// A learner's Zero Course progress, as my_zero_progress (migration 0055) returns it.
import { ZERO_BUILT } from './course'

export interface ZeroLessonRow {
  lesson: number
  stars: number
  passed: boolean
  tries: number
  /** day it was first passed, Japan time (YYYY-MM-DD; migration 0056) */
  passedOn: string | null
}

export interface ZeroProgress {
  enabled: boolean
  /** lessons that can be finished (database setting; part 1 of the build: 21) */
  maxLesson: number
  credits: { lesson: number; review: number; grad: number }
  startPath: 'zero' | 'jlpt' | null
  rows: Record<number, ZeroLessonRow>
}

export function zeroProgressFrom(raw: unknown): ZeroProgress {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const n = (v: unknown, d: number) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Number(v) : d)
  const c = (o.credits && typeof o.credits === 'object' ? o.credits : {}) as Record<string, unknown>
  const rows: Record<number, ZeroLessonRow> = {}
  for (const r of Array.isArray(o.lessons) ? o.lessons : []) {
    const x = r as Record<string, unknown>
    const lesson = n(x.lesson, 0)
    const passedOn = typeof x.passed_on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.passed_on) ? x.passed_on : null
    if (lesson >= 1 && lesson <= 50) rows[lesson] = { lesson, stars: n(x.stars, 0), passed: x.passed === true, tries: n(x.tries, 0), passedOn }
  }
  return {
    enabled: o.enabled !== false,
    maxLesson: n(o.max_lesson, ZERO_BUILT),
    credits: { lesson: n(c.lesson, 2), review: n(c.review, 5), grad: n(c.grad, 20) },
    startPath: o.start_path === 'zero' || o.start_path === 'jlpt' ? o.start_path : null,
    rows,
  }
}

/** Lessons that can be played now (the app has them and the admin opened them). */
export const playableUpTo = (p: ZeroProgress) => Math.min(p.maxLesson, ZERO_BUILT)

export const isPassed = (p: ZeroProgress, n: number) => p.rows[n]?.passed === true

/** Open = lesson 1, or the one before it is passed. */
export const isOpen = (p: ZeroProgress, n: number) => n >= 1 && n <= playableUpTo(p) && (n === 1 || isPassed(p, n - 1))

export const passedCount = (p: ZeroProgress) => Object.values(p.rows).filter((r) => r.passed).length

export const starTotal = (p: ZeroProgress) => Object.values(p.rows).reduce((s, r) => s + r.stars, 0)

/** The lesson to continue with (null = everything available is passed). */
export function nextLesson(p: ZeroProgress): number | null {
  for (let n = 1; n <= playableUpTo(p); n++) if (!isPassed(p, n)) return n
  return null
}
