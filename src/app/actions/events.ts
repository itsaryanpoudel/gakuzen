'use server'

// Events & Announcements actions. The database functions check every time
// who the caller is (admin / teacher who sent it / recipient); the checks
// here only produce friendly messages.

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin, requireStudent, requireTeacher } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { getT } from '@/lib/i18n-server'
import { IMAGE_BUCKET, IMAGE_TYPES, MAX_IMAGE_BYTES, SITE_IMAGE_PREFIX, jstInputToIso } from '@/lib/events'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim()
const ids = (fd: FormData, k: string) => [...new Set(fd.getAll(k).map(String).filter((v) => UUID.test(v)))]

function back(path: string, params: Record<string, string> = {}): never {
  const q = new URLSearchParams(params).toString()
  redirect(`${path}${q ? `?${q}` : ''}`)
}

function revalidateEverywhere(id?: string) {
  revalidatePath('/admin/events')
  revalidatePath('/teacher/messages')
  revalidatePath('/events')
  revalidatePath('/dashboard')
  if (id) {
    revalidatePath(`/admin/events/${id}`)
    revalidatePath(`/teacher/messages/${id}`)
    revalidatePath(`/events/${id}`)
  }
}

type Supabase = Awaited<ReturnType<typeof requireStudent>>['supabase']

async function removeImage(supabase: Supabase, path: string | null | undefined) {
  // site pictures (public/announce) are part of the app, not uploads
  if (!path || path.startsWith(SITE_IMAGE_PREFIX)) return
  // Best effort: a leftover image file does no harm.
  await supabase.storage.from(IMAGE_BUCKET).remove([path]).catch(() => undefined)
}

/** Common fields (title, message, audience, confirmation) from a form. */
function baseFields(fd: FormData) {
  const audience = str(fd, 'audience')
  return {
    title: str(fd, 'title'),
    description: String(fd.get('description') ?? '').replace(/\r\n/g, '\n').trim(),
    audience,
    class_ids: audience === 'classes' ? ids(fd, 'class_id') : [],
    student_ids: audience === 'students' ? ids(fd, 'student_id') : [],
    requires_confirmation: fd.get('requires_confirmation') === 'on',
    confirm_by: fd.get('requires_confirmation') === 'on' ? jstInputToIso(str(fd, 'confirm_by')) : '',
  }
}

// ---------------------------------------------------------------- admin

export async function adminSaveEventAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const editing = UUID.test(id)
  const formPath = editing ? `/admin/events/${id}` : '/admin/events/new'
  const status = str(fd, 'status') || 'draft'

  const rewardRaw = str(fd, 'reward_credits')
  const reward = rewardRaw === '' ? '' : Number(rewardRaw)
  if (reward !== '' && !(Number.isInteger(reward) && reward >= 1 && reward <= 100000)) {
    back(formPath, { error: 'The prize must be a whole number of credits (1–100,000), or empty.' })
  }

  // The current image (from the database, never from the form).
  let oldImage: string | null = null
  if (editing) {
    const { data } = await supabase.rpc('get_event', { p_id: id })
    if (!data) back('/admin/events', { error: 'That entry could not be found.' })
    oldImage = (data as { image_path: string | null }).image_path
  }

  // New image upload (optional).
  let image: string | null = oldImage
  let uploaded: string | null = null
  const file = fd.get('image')
  if (file instanceof File && file.size > 0) {
    if (!IMAGE_TYPES.includes(file.type)) back(formPath, { error: 'The image must be a JPG, PNG or WebP file.' })
    if (file.size > MAX_IMAGE_BYTES) back(formPath, { error: 'The image is too large (2 MB maximum).' })
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
    const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`
    const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type })
    if (error) {
      back(formPath, {
        error: `The image could not be uploaded (${error.message}). Has migration 0006 been run in Supabase?`,
      })
    }
    uploaded = path
    image = path
  } else if (fd.get('remove_image') === 'on') {
    image = null
  }

  const payload = {
    ...baseFields(fd),
    category: str(fd, 'category'),
    image_path: image ?? '',
    reward_credits: reward === '' ? '' : String(reward),
    starts_at: jstInputToIso(str(fd, 'starts_at')),
    ends_at: jstInputToIso(str(fd, 'ends_at')),
    publish_at: jstInputToIso(str(fd, 'publish_at')),
    status,
  }
  const { data: savedId, error } = await supabase.rpc('save_event', { p_id: editing ? id : null, p: payload })
  if (error || !savedId) {
    await removeImage(supabase, uploaded)
    back(formPath, { error: friendlyError(error) })
  }
  if (oldImage && oldImage !== image) await removeImage(supabase, oldImage)

  revalidateEverywhere(savedId as string)
  const word = status === 'published' ? 'Published.' : status === 'completed' ? 'Saved as completed.' : 'Saved as draft.'
  back(`/admin/events/${savedId}`, { ok: word })
}

export async function adminSetEventStatusAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const status = str(fd, 'status')
  const returnTo = str(fd, 'return_to') === 'list' ? '/admin/events' : `/admin/events/${id}`
  if (!UUID.test(id)) back('/admin/events', { error: 'Invalid request.' })
  const { error } = await supabase.rpc('set_event_status', { p_id: id, p_status: status })
  if (error) back(returnTo, { error: friendlyError(error) })
  revalidateEverywhere(id)
  const word = status === 'published' ? 'Published.' : status === 'completed' ? 'Marked as completed.' : 'Moved back to draft.'
  back(returnTo, { ok: word })
}

export async function adminDeleteEventAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  if (!UUID.test(id)) back('/admin/events', { error: 'Invalid request.' })
  const { data, error } = await supabase.rpc('delete_event', { p_id: id })
  if (error) back(`/admin/events/${id}`, { error: friendlyError(error) })
  await removeImage(supabase, data as string | null)
  revalidateEverywhere(id)
  back('/admin/events', { ok: 'Deleted.' })
}

export async function adminAwardRewardAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = str(fd, 'id')
  const path = `/admin/events/${id}`
  if (!UUID.test(id)) back('/admin/events', { error: 'Invalid request.' })
  const usernames = [
    ...new Set(
      str(fd, 'usernames')
        .split(/[\s,、，]+/)
        .map((u) => u.replace(/^@/, '').trim())
        .filter(Boolean),
    ),
  ]
  if (usernames.length === 0) back(path, { error: 'Please enter at least one username.' })
  const { data, error } = await supabase.rpc('admin_award_event_reward', {
    p_id: id,
    p_usernames: usernames,
    p_reason: str(fd, 'reason') || null,
  })
  if (error) back(path, { error: friendlyError(error) })
  const r = data as { awarded: number; already: number; unknown: string[] }
  const parts = [`Prize given to ${r.awarded} student${r.awarded === 1 ? '' : 's'}.`]
  if (r.already) parts.push(`${r.already} already had it.`)
  if (r.unknown?.length) parts.push(`Not found: ${r.unknown.join(', ')}.`)
  revalidatePath(path)
  back(path, r.unknown?.length && !r.awarded ? { error: parts.join(' ') } : { ok: parts.join(' ') })
}

// ---------------------------------------------------------------- teacher

export async function teacherSaveMessageAction(fd: FormData) {
  const { supabase } = await requireTeacher()
  const t = getT()
  const id = str(fd, 'id')
  const editing = UUID.test(id)
  const formPath = editing ? `/teacher/messages/${id}` : '/teacher/messages/new'
  const status = str(fd, 'status') === 'published' ? 'published' : 'draft'

  // Keep the original send time when editing a message that was already sent;
  // a draft that is sent now gets "now".
  let publishAt = ''
  if (editing) {
    const { data } = await supabase.rpc('get_event', { p_id: id })
    const old = data as { status: string; publish_at: string } | null
    if (!old) back('/teacher/messages', { error: t('err.event_not_found') })
    if (old.status !== 'draft') publishAt = old.publish_at
  }

  const payload = { ...baseFields(fd), category: 'announcement', publish_at: publishAt, status }
  const { data: savedId, error } = await supabase.rpc('save_event', { p_id: editing ? id : null, p: payload })
  if (error || !savedId) back(formPath, { error: friendlyError(error) })
  revalidateEverywhere(savedId as string)
  back(`/teacher/messages/${savedId}`, { ok: t('msg.saved') })
}

export async function teacherSetMessageStatusAction(fd: FormData) {
  const { supabase } = await requireTeacher()
  const t = getT()
  const id = str(fd, 'id')
  const status = str(fd, 'status') === 'published' ? 'published' : 'draft'
  if (!UUID.test(id)) back('/teacher/messages', { error: t('err.invalidRequest') })
  const { error } = await supabase.rpc('set_event_status', { p_id: id, p_status: status })
  if (error) back(`/teacher/messages/${id}`, { error: friendlyError(error) })
  revalidateEverywhere(id)
  back(`/teacher/messages/${id}`, { ok: t('msg.saved') })
}

export async function teacherDeleteMessageAction(fd: FormData) {
  const { supabase } = await requireTeacher()
  const t = getT()
  const id = str(fd, 'id')
  if (!UUID.test(id)) back('/teacher/messages', { error: t('err.invalidRequest') })
  const { error } = await supabase.rpc('delete_event', { p_id: id })
  if (error) back(`/teacher/messages/${id}`, { error: friendlyError(error) })
  revalidateEverywhere(id)
  back('/teacher/messages', { ok: t('msg.deleted') })
}

// ---------------------------------------------------------------- students

export async function confirmEventAction(fd: FormData) {
  const { supabase } = await requireStudent()
  const t = getT()
  const id = str(fd, 'id')
  const returnTo = str(fd, 'return_to')
  const path = returnTo === 'dashboard' ? '/dashboard' : returnTo === 'list' ? '/events' : `/events/${id}`
  if (!UUID.test(id)) back('/events', { error: t('err.invalidRequest') })
  const { error } = await supabase.rpc('confirm_event', { p_id: id })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath('/events')
  revalidatePath('/dashboard')
  revalidatePath(`/events/${id}`)
  back(path, returnTo === 'dashboard' ? {} : { ok: t('events.thanks') })
}
