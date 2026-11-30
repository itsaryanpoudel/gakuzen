import { roleLabel } from '@/lib/staff-dashboard'
import type { DictKey } from '@/lib/i18n'

type TT = (key: string, values?: Record<string, string | number>) => string

/** The person's role, next to their username. */
export function RoleChip({ role, name, t, dark = false }: { role: string; name: string | null; t: TT; dark?: boolean }) {
  const tone = dark
    ? 'bg-white/15 text-white ring-1 ring-white/25'
    : role === 'admin'
      ? 'bg-vermillion/15 text-[#C2410C]'
      : role === 'teacher'
        ? 'bg-mint/15 text-[#087F5B]'
        : role === 'student'
          ? 'bg-sky/15 text-[#1864AB]'
          : 'bg-grape/15 text-grape'
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-px text-[10px] font-bold leading-4 ${tone}`}
      data-testid="sd-role-chip"
      data-role={role}
    >
      {roleLabel(role, name, t as (k: DictKey) => string)}
    </span>
  )
}
