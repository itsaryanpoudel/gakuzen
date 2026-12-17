'use server'

import { revalidatePath } from 'next/cache'
import { requireStudent } from '@/lib/auth'

// ------------------------------------------------ album (0053): private photos

const ALBUM_BUCKET = 'ikouzen-photos'
const CATS = ['onsen', 'park', 'food', 'festival', 'drive', 'garden', 'other']
const str = (v: FormDataEntryValue | null, n: number) => String(v ?? '').trim().slice(0, n)
const errOf = (m: string) =>
  m.includes('ikz_locked') ? 'locked' : m.includes('ikz_too_many_items') ? 'too_many' : m.includes('invalid_request') ? 'invalid' : 'error'

/**
 * One photo, already made smaller by the phone: "full" (JPG, at most 2 MB)
 * and "thumb" (small preview). Saved in my own folder, then recorded.
 * Answers null when saved, or an error code.
 */
export async function uploadPhoto(fd: FormData): Promise<string | null> {
  const { supabase, user } = await requireStudent()
  const full = fd.get('full')
  const thumb = fd.get('thumb')
  const cat = str(fd.get('cat'), 12)
  const taken = str(fd.get('taken'), 10)
  const w = Number(fd.get('w'))
  const h = Number(fd.get('h'))
  if (!(full instanceof File) || !(thumb instanceof File) || full.type !== 'image/jpeg' || thumb.type !== 'image/jpeg'
      || full.size < 1 || full.size > 2 * 1024 * 1024 || thumb.size < 1 || thumb.size > 300 * 1024
      || !CATS.includes(cat) || !/^\d{4}-\d{2}-\d{2}$/.test(taken)
      || !Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 4000 || h > 4000) return 'invalid'
  // Am I allowed in (and is there room)? Checked before anything is uploaded.
  const { error: locked } = await supabase.rpc('ikouzen_album')
  if (locked) return errOf(locked.message)

  const id = crypto.randomUUID()
  const base = `${user.id}/${id}`
  const store = supabase.storage.from(ALBUM_BUCKET)
  const up1 = await store.upload(`${base}.jpg`, full, { contentType: 'image/jpeg' })
  if (up1.error) return 'upload'
  const up2 = await store.upload(`${base}_t.jpg`, thumb, { contentType: 'image/jpeg' })
  if (up2.error) {
    await store.remove([`${base}.jpg`]).catch(() => undefined)
    return 'upload'
  }
  const { error } = await supabase.rpc('ikouzen_add_photo', {
    p_id: id, p_cat: cat, p_place: str(fd.get('place'), 60), p_note: str(fd.get('note'), 300),
    p_taken: taken, p_w: w, p_h: h, p_bytes: full.size + thumb.size,
  })
  if (error) {
    await store.remove([`${base}.jpg`, `${base}_t.jpg`]).catch(() => undefined)
    return errOf(error.message)
  }
  revalidatePath('/ikouzen', 'layout')
  return null
}

export async function editPhoto(p: { id: string; cat: string; place: string; note: string; taken: string }) {
  const { supabase } = await requireStudent()
  if (!CATS.includes(p.cat) || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.taken))) return 'invalid'
  const { error } = await supabase.rpc('ikouzen_edit_photo', {
    p_id: String(p.id).slice(0, 40), p_cat: p.cat, p_place: String(p.place ?? '').trim().slice(0, 60),
    p_note: String(p.note ?? '').trim().slice(0, 300), p_taken: p.taken,
  })
  if (error) return errOf(error.message)
  revalidatePath('/ikouzen', 'layout')
  return null
}

export async function deletePhoto(id: string) {
  const { supabase } = await requireStudent()
  const { data, error } = await supabase.rpc('ikouzen_delete_photo', { p_id: String(id).slice(0, 40) })
  if (error) return errOf(error.message)
  const base = String(data)
  await supabase.storage.from(ALBUM_BUCKET).remove([`${base}.jpg`, `${base}_t.jpg`]).catch(() => undefined)
  revalidatePath('/ikouzen', 'layout')
  return null
}
