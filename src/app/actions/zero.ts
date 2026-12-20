'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { getT } from '@/lib/i18n-server'

export interface ZeroResult {
  ok: boolean
  error?: string
  passed?: boolean
  stars?: number
  best?: number
  first?: boolean
  credits?: number
  balance?: number
}

/** A finished Zero Course lesson: the database gives the stars and (first pass only) the credits. */
export async function zeroCompleteAction(lesson: number, correct: number, total: number): Promise<ZeroResult> {
  if (![lesson, correct, total].every((n) => Number.isInteger(n))) return { ok: false, error: friendlyError(null) }
  const { supabase, user, viewAs } = await getSessionUser()
  if (!user) return { ok: false, error: friendlyError({ message: 'not_authenticated' }) }
  if (viewAs) return { ok: false, error: friendlyError({ message: 'preview_mode' }) }
  const { data, error } = await supabase.rpc('zero_complete', { p_lesson: lesson, p_correct: correct, p_total: total })
  if (error) return { ok: false, error: friendlyError(error) }
  const r = (data ?? {}) as Omit<ZeroResult, 'ok'>
  revalidatePath('/zero')
  return { ok: true, ...r }
}

/** Settings → How I study: 'zero' (new to Japanese) or 'jlpt'. */
export async function setStartPathAction(formData: FormData) {
  const path = String(formData.get('start_path') ?? '')
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('set_start_path', { p_path: path })
  if (error) redirect('/settings?pathError=' + encodeURIComponent(friendlyError(error)) + '#path')
  revalidatePath('/', 'layout')
  redirect('/settings?pathSaved=1#path')
}

/** Admin → Zero Course: on/off and the credits for a lesson, a review test and the graduation test. */
export async function saveZeroSettingsAction(formData: FormData) {
  const num = (k: string) => Math.round(Number(formData.get(k)))
  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('admin_zero_save_settings', {
    p_enabled: formData.get('enabled') === 'on',
    p_lesson: num('credits_lesson'),
    p_review: num('credits_review'),
    p_grad: num('credits_grad'),
  })
  if (error) redirect('/admin/zero?error=' + encodeURIComponent(friendlyError(error)))
  revalidatePath('/zero')
  redirect('/admin/zero?ok=' + encodeURIComponent(getT()('azero.saved')))
}
