import { AVATAR_BG, type AvatarColor } from '@/lib/profile-extras'

/** Round avatar: the chosen emoji on a colour, or the first letter of the username. */
export function Avatar({
  emoji,
  color,
  name,
  className = 'h-14 w-14 text-3xl',
}: {
  emoji: string | null
  color: AvatarColor | null
  name: string
  className?: string
}) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_BG[color ?? 'indigo']} shadow-md ring-4 ring-white/60 ${className}`}
      aria-hidden="true"
      data-testid="avatar"
    >
      {emoji ?? <span className="font-heading text-white">{name.slice(0, 1).toUpperCase()}</span>}
    </span>
  )
}
