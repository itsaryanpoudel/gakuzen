import type { Growth } from '@/lib/types'

/** Progress bar toward the next growth level. */
export function GrowthBar({ growth, lifetime }: { growth: Growth; lifetime: number }) {
  const from = growth.current_min ?? 0
  const to = growth.next_min ?? null
  const percent = to === null ? 100 : Math.max(0, Math.min(100, ((lifetime - from) / Math.max(1, to - from)) * 100))
  return (
    <div className="h-2 w-full rounded-full bg-sand/50" role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-2 rounded-full bg-indigo" style={{ width: `${Math.max(percent, 2)}%` }} />
    </div>
  )
}
