import { cache } from 'react'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { canOpen, firstArea } from '@/lib/admin-areas'
import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/types'
import { readViewAsCookie } from '@/lib/view-as'

/**
 * The logged-in user and their profile, or nulls when logged out.
 * Cached for the duration of one request, so the header and the page share
 * a single check instead of each asking Supabase again.
 */
export const getSessionUser = cache(async function getSessionUser() {
  const supabase = createClient()
  // getClaims() checks the login token's signature locally when the project
  // uses Supabase's signing keys (no network round trip), and falls back to
  // asking the Auth server otherwise.
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) return { supabase, user: null, profile: null, realRole: null, viewAs: null }
  const user = { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : '' }

  const { data: realProfile } = await supabase
    .from('profiles')
    .select('id, username, role, status, preferred_language, show_in_community')
    .eq('id', user.id)
    .maybeSingle<Profile>()
  let profile = realProfile

  // View As (admins only): pages see the previewed role (the database
  // connection is read-only meanwhile). The real role stays in `realRole`.
  let viewAs: { role: string; name: string } | null = null
  const wanted = readViewAsCookie()
  if (realProfile?.role === 'admin' && wanted && wanted !== 'admin') {
    const { data: role } = await supabase.from('roles').select('key, name').eq('key', wanted).maybeSingle<{ key: string; name: string }>()
    if (role) {
      viewAs = { role: role.key, name: role.name }
      profile = { ...realProfile, role: role.key }
    }
  }

  return {
    supabase, // already read-only during View As (lib/supabase/server.ts)
    user,
    profile,
    realRole: realProfile?.role ?? null,
    viewAs,
  }
})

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

export interface MyPermissions {
  role: string
  perms: string[]
  blocked: { perm: string; reason: string | null }[]
}

/**
 * My ticks (Admin → Roles & Permissions) minus features blocked for me
 * (migration 0046). Before 0046 is run: everything open.
 */
export const getMyPermissions = cache(async function getMyPermissions(): Promise<MyPermissions | null> {
  const { supabase, user } = await getSessionUser()
  if (!user) return null
  try {
    const { data, error } = await supabase.rpc('my_permissions')
    if (error || !data) return null
    return {
      role: String(data.role ?? ''),
      perms: Array.isArray(data.perms) ? data.perms.map(String) : [],
      blocked: Array.isArray(data.blocked) ? data.blocked : [],
    }
  } catch {
    return null
  }
})

/**
 * Is this study feature locked for me? Returns { reason } when it is, else
 * null. The admin is never locked; before migration 0046 nothing is.
 */
export async function featureLock(perm: string): Promise<{ reason: string | null } | null> {
  const { profile, viewAs } = await getSessionUser()
  if (!profile || (profile.role === 'admin' && !viewAs)) return null
  const me = await getMyPermissions()
  if (!me || me.role === 'admin' || me.perms.includes(perm)) return null
  return { reason: me.blocked.find((b) => b.perm === perm)?.reason ?? null }
}

/** The admin areas (m_*) I may manage; admins: null = everything. */
export async function myManagePerms(): Promise<string[] | null> {
  const { profile, viewAs } = await getSessionUser()
  if (profile?.role === 'admin' && !viewAs) return null
  // View As is a preview: admin pages stay closed while it is on
  if (viewAs || !profile || profile.role === 'student' || profile.role === 'admin') return []
  const me = await getMyPermissions()
  return (me?.perms ?? []).filter((p) => p.startsWith('m_'))
}

/**
 * For admin pages. The admin opens everything; a sub-admin / senior /
 * teacher only the areas ticked for their role. Others get a plain 404, so
 * the admin area isn't advertised. The database checks again on every action.
 * During View As the admin pages are closed too (as for the previewed role).
 */
export async function requireAdmin() {
  const session = await requireStudent()
  if (session.profile.role === 'admin') return session
  const perms = await myManagePerms()
  if (!perms || perms.length === 0) notFound()
  const path = headers().get('x-gz-path') ?? ''
  if (canOpen(path, perms)) return session
  const home = firstArea(perms)
  if (path === '/admin' && home) redirect(home)
  notFound()
}

/** For teacher pages (teachers and admins). Others get a plain 404. */
export async function requireTeacher() {
  const session = await requireStudent()
  if (session.profile.role !== 'teacher' && session.profile.role !== 'admin') notFound()
  return session
}
