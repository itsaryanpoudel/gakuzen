'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { jstInputToIso } from '@/lib/events'
import {
  MAX_SPECIES_IMAGE_BYTES, RARITIES, SPECIES_BUCKET, SPECIES_IMAGE_TYPES, SPECIES_KINDS, validSpeciesImage,
  type Rarity, type SpeciesKind,
} from '@/lib/species'

/** Admin → Species Library and Special Events (migration 0034). The database checks admin rights again. */
function back(path: string, ok: string, error?: { message?: string } | null): never {
  revalidatePath(path)
  redirect(`${path}?${error ? `error=${encodeURIComponent(friendlyError(error))}` : `ok=${encodeURIComponent(ok)}&t=${Date.now()}`}`)
}

/** Add or edit a species. A new picture (PNG/WebP, 1 MB) is uploaded to the "species-images" bucket. */
export async function saveSpeciesAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/species'
  const idRaw = String(fd.get('id') ?? '')
  const id = /^\d+$/.test(idRaw) ? Number(idRaw) : null
  const nameEn = String(fd.get('name_en') ?? '').trim().slice(0, 60)
  const nameJa = String(fd.get('name_ja') ?? '').trim().slice(0, 60)
  const kind = String(fd.get('kind') ?? '') as SpeciesKind
  const rarity = String(fd.get('rarity') ?? '') as Rarity
  const hidden = fd.get('hidden') === 'on'
  let image = String(fd.get('image') ?? '').trim()
  if (!nameEn) back(path, '', { message: 'A name is needed.' })
  if (!SPECIES_KINDS.includes(kind) || !RARITIES.includes(rarity)) back(path, '', { message: 'invalid_request' })

  const file = fd.get('file')
  if (file instanceof File && file.size > 0) {
    if (!SPECIES_IMAGE_TYPES.includes(file.type)) back(path, '', { message: 'The picture must be a PNG or WebP file (with a see-through background).' })
    if (file.size > MAX_SPECIES_IMAGE_BYTES) back(path, '', { message: 'The picture is too large (1 MB maximum).' })
    const filePath = `${crypto.randomUUID()}.${file.type === 'image/webp' ? 'webp' : 'png'}`
    const { error } = await supabase.storage.from(SPECIES_BUCKET).upload(filePath, file, { contentType: file.type })
    if (error) back(path, '', { message: `The picture could not be uploaded (${error.message}). Has 0034 been run in Supabase?` })
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
    image = `${base}/storage/v1/object/public/${SPECIES_BUCKET}/${filePath}`
  }
  if (!validSpeciesImage(image)) back(path, '', { message: 'A picture is needed.' })

  const { error } = await supabase.rpc('admin_save_species', {
    p_id: id, p_name_en: nameEn, p_name_ja: nameJa, p_kind: kind, p_rarity: rarity, p_image: image, p_hidden: hidden,
  })
  back(path, id ? `“${nameEn}” saved.` : `“${nameEn}” added to the library.`, error)
}

/** Save an event: the form sends its species and rules as JSON (built by the editor). */
export async function saveSpeciesEventAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const path = '/admin/species/events'
  const id = String(fd.get('id') ?? '')
  const title = String(fd.get('title') ?? '').trim().slice(0, 80)
  const message = String(fd.get('message') ?? '').trim().slice(0, 300)
  const starts = jstInputToIso(String(fd.get('starts_at') ?? ''))
  const ends = jstInputToIso(String(fd.get('ends_at') ?? ''))
  const mode = String(fd.get('mode') ?? 'test')
  let items: unknown = []
  try {
    items = JSON.parse(String(fd.get('items') ?? '[]'))
  } catch {
    back(path, '', { message: 'invalid_request' })
  }
  if (!title) back(path, '', { message: 'invalid_title' })
  if (!starts || !ends) back(path, '', { message: 'invalid_dates' })
  if (!['off', 'test', 'live'].includes(mode)) back(path, '', { message: 'invalid_request' })
  const { error } = await supabase.rpc('admin_save_species_event', {
    p_id: /^[0-9a-f-]{36}$/.test(id) ? id : null,
    p_title: title, p_message: message, p_starts: starts, p_ends: ends, p_mode: mode, p_items: items,
  })
  const word = mode === 'live' ? 'live for everyone' : mode === 'test' ? 'in test mode (only admins see it)' : 'switched off'
  back(path, `“${title}” saved — ${word}.`, error)
}

export async function deleteSpeciesEventAction(fd: FormData) {
  const { supabase } = await requireAdmin()
  const id = String(fd.get('id') ?? '')
  const { error } = await supabase.rpc('admin_delete_species_event', { p_id: id })
  back('/admin/species/events', 'Event deleted.', error)
}
