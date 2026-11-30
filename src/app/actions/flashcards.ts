'use server'

import { getSessionUser } from '@/lib/auth'

/** "I know it" (true) or "Review again" (false) for one card. No credits. */
export async function answerFlashcardAction(key: string, known: boolean): Promise<boolean> {
  if (typeof key !== 'string' || key.length > 200 || typeof known !== 'boolean') return false
  const { supabase, user } = await getSessionUser()
  if (!user) return false
  const { error } = await supabase.rpc('flashcard_answer', { p_key: key, p_known: known })
  return !error
}
