'use server'

import { getSessionUser } from '@/lib/auth'
import type { PeopleData } from '@/components/dashboard/people-box'

/**
 * Dashboard → People: one tab / search / page. The database decides who
 * the viewer may see (staff_people: admins everyone, other roles only the
 * students in their own classes). During View As the previewed role is used.
 */
export async function searchPeopleAction(tab: string, q: string, offset: number): Promise<PeopleData | null> {
  if (!/^[a-z][a-z0-9_]{0,29}$/.test(tab) || q.length > 60 || !Number.isInteger(offset) || offset < 0) return null
  const { supabase, user, viewAs } = await getSessionUser()
  if (!user) return null
  const { data, error } = await supabase.rpc('staff_people', { p_tab: tab, p_q: q || null, p_offset: offset, p_view_as: viewAs?.role ?? null })
  return error ? null : (data as PeopleData)
}
