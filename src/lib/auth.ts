import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/types'

/** The logged-in user and their profile, or nulls when logged out. */
export async function getSessionUser() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { supabase, user: null, profile: null }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, role, status, preferred_language, show_in_community')
    .eq('id', user.id)
    .maybeSingle<Profile>()

  return { supabase, user, profile }
}

/**
 * For pages only logged-in, active students may see. Logged-out visitors
 * go to /login; suspended accounts go to /suspended.
 */
export async function requireStudent() {
  const session = await getSessionUser()
  if (!session.user) redirect('/login')
  if (!session.profile) redirect('/not-ready')
  if (session.profile.status !== 'active') redirect('/suspended')
  return { ...session, user: session.user, profile: session.profile }
}

/**
 * For admin pages. Non-admins get a plain 404, so the admin area isn't
 * advertised. The database checks admin rights again on every action.
 */
export async function requireAdmin() {
  const session = await requireStudent()
  if (session.profile.role !== 'admin') notFound()
  return session
}

/** For teacher pages (teachers and admins). Others get a plain 404. */
export async function requireTeacher() {
  const session = await requireStudent()
  if (session.profile.role !== 'teacher' && session.profile.role !== 'admin') notFound()
  return session
}
