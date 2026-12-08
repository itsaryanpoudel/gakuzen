'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'

/** Admin → Kanji Fishing (migration 0023). The database checks admin rights again and logs every change. */
function done(ok: string, error?: { message?: string } | null) {
  revalidatePath('/admin/fishing')
  redirect(`/admin/fishing?${error ? `error=${encodeURIComponent(friendlyError(error))}` : `ok=${encodeURIComponent(ok)}`}`)
}

export async function setFishingAutoApproveAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const on = formData.get('on') === '1'
  const { error } = await supabase.rpc('admin_set_fishing_auto_approve', { p_on: on })
  done(on ? 'Auto-approve is on: everyone at the level can play without asking.' : 'Auto-approve is off: you approve each person here.', error)
}

export async function decideFishingAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const username = String(formData.get('username') ?? '').slice(0, 60)
  const approve = formData.get('approve') === '1'
  const { error } = await supabase.rpc('admin_decide_fishing', { p_username: username, p_approve: approve })
  done(approve ? `@${username} can play Kanji Fishing now.` : `@${username} can't play for now (they can ask again).`, error)
}

const DAY = 24 * 60 * 60 * 1000

/**
 * Give a pass (0025): play for a while even below the level. length = 1 / 7 / 30 days from now,
 * or 'date' = until the end of that day (Japan time). extend_from = add the days to a pass's current end.
 */
export async function giveFishingPassAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const username = String(formData.get('username') ?? '').trim().slice(0, 60)
  const length = String(formData.get('length') ?? '')
  const date = String(formData.get('date') ?? '')
  const from = Date.parse(String(formData.get('extend_from') ?? ''))
  let until: string | null = null
  if (length === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(date)) until = `${date}T23:59:59+09:00`
  else if (['1', '7', '30'].includes(length)) until = new Date(Math.max(Date.now(), Number.isNaN(from) ? 0 : from) + Number(length) * DAY).toISOString()
  if (!username || !until) {
    done('', { message: 'invalid_request' })
    return
  }
  const { error } = await supabase.rpc('admin_give_fishing_pass', { p_username: username, p_until: until })
  const end = new Date(until).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })
  done(`@${username} can play Kanji Fishing until ${end} (Japan time).`, error)
}

export async function endFishingPassAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const username = String(formData.get('username') ?? '').slice(0, 60)
  const { error } = await supabase.rpc('admin_end_fishing_pass', { p_username: username })
  done(`@${username}'s pass has ended (the normal rule is back).`, error)
}

/** Say no to someone's "Ask for a pass" (they can ask again after a day). */
export async function declineFishingPassAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const username = String(formData.get('username') ?? '').slice(0, 60)
  const { error } = await supabase.rpc('admin_decline_fishing_pass', { p_username: username })
  done(`No pass for @${username} this time (they can ask again after a day).`, error)
}

/** Open days for students (migration 0036), Japan time. */
export async function setFishingScheduleAction(formData: FormData) {
  const { supabase } = await requireAdmin()
  const on = formData.get('on') === '1'
  const days = formData.getAll('days').map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
  const allDay = formData.get('all_day') === '1'
  const from = allDay ? '' : String(formData.get('from') ?? '').slice(0, 5)
  const to = allDay ? '' : String(formData.get('to') ?? '').slice(0, 5)
  const { error } = await supabase.rpc('admin_set_fishing_schedule', { p_on: on, p_days: days, p_from: from, p_to: to })
  done(on ? 'Open days saved. Students can only play on those days (Japan time).' : 'Open days are off: students can play every day.', error)
}
