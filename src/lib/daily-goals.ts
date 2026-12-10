/** Today's goals from my_daily_goals (migration 0039). */
export type GoalCount = { done: number; need: number }
export interface DailyGoals {
  day: string
  quiz: GoalCount
  cards: GoalCount
  /** null when the person can't fish today (no access, or a closed day) */
  fishing: GoalCount | null
  /** the fish closest to starving, when one has under 12 hours left */
  hungry: { word: string; count: number; hours: number } | null
  left: number
  reward: number
  claimed: boolean
  hidden: boolean
  popup_due: boolean
  balance?: number
}

/** Pages where the 📋 button stays out of the way (a quiz, a flashcard session, fishing). */
export function goalsHiddenOn(path: string): boolean {
  return (
    path.startsWith('/quiz/') ||
    path.startsWith('/flashcards/study') ||
    path === '/fishing' ||
    path.startsWith('/fishing/battle')
  )
}
