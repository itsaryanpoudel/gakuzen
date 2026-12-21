'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { getT } from '@/lib/i18n-server'
import { isDailyTheme, type ThemeProgress } from '@/lib/daily/themes'

export interface DailyResult extends Partial<ThemeProgress> {
  ok: boolean
  error?: string
  credits?: number
  balance?: number
  passed?: boolean
  score?: number
  first?: boolean
  pass_pct?: number
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** "Done with this part": the database counts it (once) and gives the lesson credits when the whole lesson is read. */
export async function dailyReadPartAction(partId: string): Promise<DailyResult> {
  if (!UUID.test(partId)) return { ok: false, error: friendlyError(null) }
  const { supabase, user, viewAs } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  if (viewAs) return { ok: false, error: friendlyError({ message: 'preview_mode' }) }
  const { data, error } = await supabase.rpc('daily_read_part', { p_part: partId })
  if (error) return { ok: false, error: friendlyError(error) }
  revalidatePath('/daily')
  return { ok: true, ...((data ?? {}) as Omit<DailyResult, 'ok'>) }
}

/** A finished theme quiz (made and scored in the browser; credits on the first pass only). */
export async function dailyQuizCompleteAction(theme: string, correct: number, total: number): Promise<DailyResult> {
  if (!isDailyTheme(theme) || ![correct, total].every((n) => Number.isInteger(n))) return { ok: false, error: friendlyError(null) }
  const { supabase, user, viewAs } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  if (viewAs) return { ok: false, error: friendlyError({ message: 'preview_mode' }) }
  const { data, error } = await supabase.rpc('daily_quiz_complete', { p_theme: theme, p_correct: correct, p_total: total })
  if (error) return { ok: false, error: friendlyError(error) }
  revalidatePath('/daily')
  return { ok: true, ...((data ?? {}) as Omit<DailyResult, 'ok'>) }
}

// --- Admin → Daily life -------------------------------------------------------

function back(theme: string, q: string) {
  return isDailyTheme(theme) ? `/admin/daily/${theme}?${q}` : `/admin/daily?${q}`
}

/** Publish or unpublish one item, a part or a whole theme (ids come as a comma list). */
export async function adminDailyStatusAction(formData: FormData) {
  const theme = String(formData.get('theme') ?? '')
  const status = String(formData.get('status') ?? '')
  const ids = String(formData.get('ids') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => UUID.test(s))
  const anchor = String(formData.get('anchor') ?? '').replace(/[^a-z0-9-]/gi, '')
  const { supabase } = await getSessionUser()
  const { data, error } = await supabase.rpc('admin_daily_set_status', { p_ids: ids, p_status: status })
  if (error) redirect(back(theme, 'error=' + encodeURIComponent(friendlyError(error))))
  revalidatePath('/daily', 'layout')
  revalidatePath('/admin/daily', 'layout')
  const t = getT()
  const msg = status === 'published' ? t('adaily.publishedN', { n: Number(data ?? 0) }) : t('adaily.draftedN', { n: Number(data ?? 0) })
  redirect(back(theme, 'ok=' + encodeURIComponent(msg)) + (anchor ? `#${anchor}` : ''))
}

/** Fix a word: Japanese, reading, meanings, example and tip. */
export async function adminDailySaveItemAction(formData: FormData) {
  const theme = String(formData.get('theme') ?? '')
  const id = String(formData.get('id') ?? '')
  const s = (k: string) => String(formData.get(k) ?? '')
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('admin_daily_save_item', {
    p_id: id,
    p_ja: s('ja'),
    p_kana: s('kana'),
    p_meaning_en: s('meaning_en'),
    p_meaning_ne: s('meaning_ne'),
    p_example_ja: s('example_ja'),
    p_example_en: s('example_en'),
    p_example_ne: s('example_ne'),
    p_note_en: s('note_en'),
    p_note_ne: s('note_ne'),
  })
  if (error) redirect(back(theme, 'error=' + encodeURIComponent(friendlyError(error))))
  revalidatePath('/daily', 'layout')
  redirect(back(theme, 'ok=' + encodeURIComponent(getT()('adaily.saved'))) + `#item-${id}`)
}

/** Credits for a finished lesson / passed quiz, and the pass mark. */
export async function adminDailySettingsAction(formData: FormData) {
  const num = (k: string) => Math.round(Number(formData.get(k)))
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('admin_daily_save_settings', {
    p_lesson: num('credits_lesson'),
    p_quiz: num('credits_quiz'),
    p_pass: num('pass_pct'),
  })
  if (error) redirect('/admin/daily?error=' + encodeURIComponent(friendlyError(error)))
  revalidatePath('/daily', 'layout')
  redirect('/admin/daily?ok=' + encodeURIComponent(getT()('adaily.saved')))
}
