import type { SupabaseClient } from '@supabase/supabase-js'
import type { DailyItem, DailyPart, DailyTheme } from './themes'

const ITEM_COLS = 'id, part_id, position, ja, kana, meaning_en, meaning_ne, example_ja, example_en, example_ne, note_en, note_ne, status'

/**
 * A theme's lesson parts with their items, in order. The database only
 * gives students PUBLISHED items (admins also get drafts), and parts with
 * nothing to show are left out.
 */
export async function loadThemeParts(supabase: SupabaseClient, theme: DailyTheme): Promise<{ parts: DailyPart[]; error: boolean }> {
  const [pr, ir] = await Promise.all([
    supabase.from('daily_parts').select('id, position, title_en, title_ja, title_ne').eq('theme', theme).order('position'),
    supabase.from('daily_items').select(ITEM_COLS).eq('theme', theme).order('position').limit(2000),
  ])
  if (pr.error || ir.error) return { parts: [], error: true }
  const items = (ir.data ?? []) as DailyItem[]
  const parts = ((pr.data ?? []) as Omit<DailyPart, 'items'>[])
    .map((p) => ({ ...p, items: items.filter((i) => i.part_id === p.id).sort((a, b) => a.position - b.position) }))
    .filter((p) => p.items.length > 0)
  return { parts, error: false }
}

export interface DailySettings {
  credits_lesson: number
  credits_quiz: number
  pass_pct: number
}

export async function loadDailySettings(supabase: SupabaseClient): Promise<DailySettings> {
  const { data } = await supabase.from('daily_settings').select('credits_lesson, credits_quiz, pass_pct').maybeSingle<DailySettings>()
  return data ?? { credits_lesson: 2, credits_quiz: 5, pass_pct: 70 }
}
