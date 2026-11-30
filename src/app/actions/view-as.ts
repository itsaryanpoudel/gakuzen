'use server'

import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'
import { VIEW_AS_COOKIE } from '@/lib/view-as'

/** Admin → View As: start previewing the site as another role. */
export async function startViewAsAction(formData: FormData) {
  const role = String(formData.get('role') ?? '')
  const { supabase, realRole, viewAs } = await getSessionUser()
  // Only real admins (the real role, not a previewed one), and not while already previewing.
  if (realRole !== 'admin' || viewAs) notFound()
  if (!/^[a-z][a-z0-9_]{1,29}$/.test(role) || role === 'admin') redirect('/admin/view-as?error=' + encodeURIComponent('Choose a role.'))
  const { data } = await supabase.from('roles').select('key').eq('key', role).maybeSingle()
  if (!data) redirect('/admin/view-as?error=' + encodeURIComponent('That role does not exist.'))
  cookies().set(VIEW_AS_COOKIE, role, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 8, // ends by itself after 8 hours
  })
  redirect('/dashboard')
}

/** The "Exit View As" button: back to the normal admin view. */
export async function exitViewAsAction() {
  cookies().delete(VIEW_AS_COOKIE)
  const { realRole } = await getSessionUser()
  redirect(realRole === 'admin' ? '/admin/view-as' : '/dashboard')
}
