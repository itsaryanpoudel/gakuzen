'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getSessionUser } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { drainPush } from '@/lib/push-server'

/** Where to go back to after a friend action: only the Friends page or someone's My Page. */
function backUrl(formData: FormData, params: Record<string, string>): string {
  const raw = String(formData.get('back') ?? '/friends')
  const safe = raw.startsWith('/friends') || raw.startsWith('/u/') ? raw : '/friends'
  const url = new URL(safe, 'http://local')
  for (const k of ['ok', 'error', 'name']) url.searchParams.delete(k)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  return url.pathname + url.search
}

async function run(
  formData: FormData,
  call: (username: string) => PromiseLike<{ data: unknown; error: { message?: string } | null }>,
  okCode: (data: unknown) => string,
) {
  const username = String(formData.get('username') ?? '').trim()
  const { error, data } = await call(username)
  revalidatePath('/', 'layout') // the red number on MENU → Friends
  if (error) redirect(backUrl(formData, { error: friendlyError(error) }))
  await drainPush() // phone notification for a new or accepted request (0044)
  redirect(backUrl(formData, { ok: okCode(data), name: username }))
}

/** "Add friend": sends a request (or accepts theirs, if they already asked). */
export async function sendFriendRequestAction(formData: FormData) {
  const { supabase } = await getSessionUser()
  await run(formData, (u) => supabase.rpc('send_friend_request', { p_username: u }), (d) => String(d ?? 'sent'))
}

/** Accept (accept=1) or decline (accept=0) a request someone sent me. */
export async function respondFriendRequestAction(formData: FormData) {
  const { supabase } = await getSessionUser()
  const accept = formData.get('accept') === '1'
  await run(formData, (u) => supabase.rpc('respond_friend_request', { p_username: u, p_accept: accept }), () => (accept ? 'accepted' : 'declined'))
}

/** Take back a request I sent. */
export async function cancelFriendRequestAction(formData: FormData) {
  const { supabase } = await getSessionUser()
  await run(formData, (u) => supabase.rpc('cancel_friend_request', { p_username: u }), () => 'cancelled')
}

/** Remove a friend. */
export async function removeFriendAction(formData: FormData) {
  const { supabase } = await getSessionUser()
  await run(formData, (u) => supabase.rpc('remove_friend', { p_username: u }), () => 'removed')
}
