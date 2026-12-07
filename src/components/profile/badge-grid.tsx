import { badgeTextKeys, type Badge } from '@/lib/badges'
import { BadgeBoard, type BadgeView } from './badge-board'

// "First …" badges have their own "how to get it" sentence (no "1 quizzes").
const OWN_HOW = new Set(['quiz-1', 'perfect-1', 'grammar-1', 'fish-1', 'aqua-1', 'friend-1', 'cards-1', 'battlewin-1'])

/**
 * Colourful badges; locked ones are grey with how far along the student is.
 * Translates every text here (server side) and hands the list to the
 * clickable BadgeBoard, which shows a popup for any badge.
 */
export function BadgeGrid({
  badges,
  t,
}: {
  badges: Badge[]
  t: (key: string, values?: Record<string, string | number>) => string
}) {
  const fmt = (n: number) => n.toLocaleString('en-US')
  const views: BadgeView[] = badges.map((b) => {
    const keys = badgeTextKeys(b)
    const level = b.level ?? ''
    const star = b.group === 'star' || b.group === 'gstar'
    const g = b.group === 'gstar' ? 'Gstar' : 'Star'
    return {
      id: b.id,
      emoji: b.emoji,
      tone: b.tone,
      earned: b.earned,
      level: b.level,
      title: t(keys.title, keys.values),
      meaning: t(keys.meaning, keys.values),
      how: t(OWN_HOW.has(b.id) ? `badge.h.${b.id}` : `badge.h.${b.group}`, { target: fmt(b.target), level }),
      short: t(b.percent ? 'badge.progressPct' : 'badge.progress', { n: fmt(b.current), target: fmt(b.target) }),
      progress: star
        ? t(b.percent ? `badge.p${g}Accuracy` : `badge.p${g}Answers`, { n: fmt(b.current), level })
        : t('badge.pCount', { n: fmt(b.current), target: fmt(b.target), left: fmt(Math.max(0, b.target - b.current)) }),
      percent: Math.round((100 * b.current) / Math.max(1, b.target)),
    }
  })
  const earned = badges.filter((b) => b.earned).length
  return (
    <BadgeBoard
      badges={views}
      labels={{
        heading: t('profile.badges'),
        count: t('profile.badgesCount', { n: earned, total: badges.length }),
        hint: t('badge.hint'),
        about: t('badge.about'),
        how: t('badge.how'),
        earned: t('badge.statusEarned'),
        locked: t('badge.statusLocked'),
        earnedLine: t('badge.earnedLine'),
        close: t('badge.close'),
      }}
    />
  )
}
