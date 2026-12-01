/**
 * "Please read carefully before answering" (owner, Dec 2026): a student who
 * answers several questions in a row very quickly and gets most of them
 * wrong is probably tapping at random. Quick students who get them right are
 * never warned. Only a warning — credits work as usual.
 */
export const RUSH_FAST_MS = 3000 // an answer within 3 seconds of the question appearing is "fast"
export const RUSH_IN_A_ROW = 3 // … three answers in a row …
export const RUSH_MIN_WRONG = 2 // … with at least two of them wrong

export type RecentAnswer = { fast: boolean; wrong: boolean }

/** True when the last RUSH_IN_A_ROW answers were all fast and at least RUSH_MIN_WRONG were wrong. */
export function isRushing(recent: RecentAnswer[]): boolean {
  if (recent.length < RUSH_IN_A_ROW) return false
  const last = recent.slice(-RUSH_IN_A_ROW)
  return last.every((a) => a.fast) && last.filter((a) => a.wrong).length >= RUSH_MIN_WRONG
}
