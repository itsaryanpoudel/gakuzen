'use server'

import { redirect } from 'next/navigation'
import { furiganaForQuestion, furiganaOf } from '@/lib/furigana/server'
import { createClient } from '@/lib/supabase/server'
import { friendlyError } from '@/lib/errors'
import { getT } from '@/lib/i18n-server'
import type { QuizCurrent, QuizResult } from '@/lib/types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SCOPES = ['N1', 'N2', 'N3', 'N4', 'N5', 'ALL']
const CATEGORIES = ['kanji', 'vocabulary', 'grammar', 'mixed']

/** Starts a JLPT quiz (form on /jlpt) and opens it. */
export async function startQuizAction(formData: FormData) {
  const scope = String(formData.get('scope') ?? '')
  const category = String(formData.get('category') ?? '')
  if (!SCOPES.includes(scope) || !CATEGORIES.includes(category)) {
    redirect('/jlpt?error=' + encodeURIComponent(getT()('err.invalidRequest')))
  }
  const supabase = createClient()
  const { data, error } = await supabase.rpc('start_quiz', { p_scope: scope, p_category: category })
  if (error || !data) {
    redirect('/jlpt?error=' + encodeURIComponent(friendlyError(error)))
  }
  redirect(`/quiz/${data}`)
}

/** Starts a practice quiz from the student's Study Notebook. */
export async function startNotebookQuizAction() {
  const supabase = createClient()
  const { data, error } = await supabase.rpc('start_notebook_quiz')
  if (error || !data) {
    redirect('/notebook?error=' + encodeURIComponent(friendlyError(error)))
  }
  redirect(`/quiz/${data}`)
}

/** The current question (starts its timer the first time it's shown). */
export async function getCurrentQuestion(
  sessionId: string
): Promise<{ data?: QuizCurrent; error?: string }> {
  if (!UUID.test(sessionId)) return { error: getT()('err.invalidRequest') }
  const supabase = createClient()
  const { data, error } = await supabase.rpc('quiz_current', { p_session: sessionId })
  if (error) return { error: friendlyError(error) }
  const cur = data as QuizCurrent
  // N5 vocabulary: furigana above the kanji (question, choices, example sentence).
  if (cur.question) cur.question.ruby = furiganaForQuestion(cur.question)
  if (cur.result) cur.result.explanation_ruby = furiganaOf(cur.result.explanation_en?.split('\n')[0])
  return { data: cur }
}

/** Outcomes of the questions already answered in this quiz (for the progress dots). */
export async function getQuizOutcomes(sessionId: string): Promise<Record<number, string>> {
  if (!UUID.test(sessionId)) return {}
  const supabase = createClient()
  const { data } = await supabase
    .from('quiz_answers')
    .select('position, outcome')
    .eq('session_id', sessionId)
    .not('outcome', 'is', null)
  const out: Record<number, string> = {}
  for (const r of (data ?? []) as { position: number; outcome: string }[]) out[r.position] = r.outcome
  return out
}

/** Answer, skip or time out the current question. Safe to call twice. */
export async function submitAnswer(
  sessionId: string,
  position: number,
  action: 'answer' | 'skip' | 'timeout',
  choice?: number
): Promise<{ data?: QuizResult; error?: string }> {
  if (!UUID.test(sessionId) || !Number.isInteger(position) || position < 1) {
    return { error: getT()('err.invalidRequest') }
  }
  if (!['answer', 'skip', 'timeout'].includes(action)) return { error: getT()('err.invalidRequest') }
  if (action === 'answer' && (!Number.isInteger(choice) || (choice as number) < 0)) {
    return { error: getT()('err.invalid_choice') }
  }
  const supabase = createClient()
  const { data, error } = await supabase.rpc('quiz_submit', {
    p_session: sessionId,
    p_position: position,
    p_action: action,
    p_choice: action === 'answer' ? choice : null,
  })
  if (error) return { error: friendlyError(error) }
  const res = data as QuizResult
  res.explanation_ruby = furiganaOf(res.explanation_en?.split('\n')[0])
  return { data: res }
}

/** Saves an answered question to the Study Notebook. */
export async function saveToNotebook(
  sessionId: string,
  position: number
): Promise<{ ok?: true; error?: string }> {
  if (!UUID.test(sessionId) || !Number.isInteger(position)) return { error: getT()('err.invalidRequest') }
  const supabase = createClient()
  const { error } = await supabase.rpc('notebook_save_from_quiz', {
    p_session: sessionId,
    p_position: position,
  })
  if (error) return { error: friendlyError(error) }
  return { ok: true }
}
