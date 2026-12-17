'use server'

import { revalidatePath } from 'next/cache'
import { requireStudent } from '@/lib/auth'
import { locateTown, searchTowns, zoneOf, type TownHit } from '@/lib/ikouzen/data'

export interface IkzProfile {
  home_name: string | null
  lat: number | null
  lon: number | null
  jma_office: string | null
  jma_area: string | null
  zone: string | null
  places: { name: string; lat: number; lon: number }[]
}

/** Type the shared password. Answers null (in) or an error code. */
export async function unlockIkouzen(password: string): Promise<string | null> {
  const { supabase } = await requireStudent()
  const { data, error } = await supabase.rpc('ikouzen_unlock', { p_password: String(password ?? '').slice(0, 64) })
  if (error) return 'error'
  if (data?.ok) {
    revalidatePath('/ikouzen')
    return null
  }
  return String(data?.error ?? 'error')
}

async function myProfile(): Promise<IkzProfile | null> {
  const { supabase } = await requireStudent()
  const { data } = await supabase.rpc('ikouzen_status')
  return (data?.profile ?? null) as IkzProfile | null
}

/** Search JMA's list of cities, towns and villages. */
export async function findTowns(q: string): Promise<TownHit[]> {
  await requireStudent()
  const term = String(q ?? '').slice(0, 30)
  return term.trim() ? searchTowns(term) : []
}

async function save(p: IkzProfile & { home_name: string; lat: number; lon: number }) {
  const { supabase } = await requireStudent()
  const { error } = await supabase.rpc('ikouzen_save_home', {
    p_name: p.home_name, p_lat: p.lat, p_lon: p.lon,
    p_office: p.jma_office, p_area: p.jma_area, p_zone: p.zone, p_places: p.places,
  })
  if (error) return error.message.includes('ikz_locked') ? 'locked' : 'error'
  revalidatePath('/ikouzen')
  return null
}

/** Make this town my home area (finds it on the map). */
export async function setHome(t: TownHit): Promise<string | null> {
  const pos = await locateTown(String(t.en), String(t.prefEn))
  if (!pos) return 'not_found'
  const cur = await myProfile()
  return save({
    home_name: String(t.name).slice(0, 60), lat: pos.lat, lon: pos.lon,
    jma_office: /^\d{6}$/.test(t.office) ? t.office : null, jma_area: /^\d{7}$/.test(t.area) ? t.area : null,
    zone: zoneOf(t.office, pos.lat), places: cur?.places ?? [],
  })
}

/** Use the phone's exact position for the home weather (keeps the city for warnings). */
export async function setExactPosition(lat: number, lon: number): Promise<string | null> {
  const cur = await myProfile()
  if (!cur?.home_name || !Number.isFinite(lat) || !Number.isFinite(lon)) return 'error'
  return save({ ...cur, home_name: cur.home_name, lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 })
}

export async function addPlace(t: TownHit): Promise<string | null> {
  const cur = await myProfile()
  if (!cur?.home_name || cur.lat == null || cur.lon == null) return 'error'
  if (cur.places.length >= 3) return 'full'
  const pos = await locateTown(String(t.en), String(t.prefEn))
  if (!pos) return 'not_found'
  return save({ ...cur, home_name: cur.home_name, lat: cur.lat, lon: cur.lon,
    places: [...cur.places, { name: String(t.name).slice(0, 40), lat: pos.lat, lon: pos.lon }] })
}

export async function removePlace(index: number): Promise<string | null> {
  const cur = await myProfile()
  if (!cur?.home_name || cur.lat == null || cur.lon == null) return 'error'
  return save({ ...cur, home_name: cur.home_name, lat: cur.lat, lon: cur.lon, places: cur.places.filter((_, i) => i !== index) })
}

// ------------------------------------------------ part 2 (0051): my lists

export interface IkzItem {
  id: string
  kind: 'event' | 'offer'
  title: string
  starts: string
  ends: string | null
  time: string | null
  place: string | null
  link: string | null
  note: string | null
}
export interface IkzSaved { key: string; name: string; kind: string; lat: number; lon: number }
export interface IkzPlanStop { id: string; day: string; time: string | null; title: string; lat: number | null; lon: number | null }
export interface IkzLists { items: IkzItem[]; saved: IkzSaved[]; plan: IkzPlanStop[] }

const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)
const day = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

async function call(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { supabase } = await requireStudent()
  const { error } = await supabase.rpc(fn, args)
  if (error) {
    const m = error.message
    return m.includes('ikz_locked') ? 'locked' : m.includes('ikz_too_many_items') ? 'too_many' : m.includes('invalid_request') ? 'invalid' : 'error'
  }
  revalidatePath('/ikouzen')
  return null
}

export async function addItem(i: { kind: string; title: string; starts: string; ends?: string; time?: string; place?: string; link?: string; note?: string }) {
  const starts = day(i.starts)
  if (!starts || !str(i.title, 80) || (i.kind !== 'event' && i.kind !== 'offer')) return 'invalid'
  return call('ikouzen_add_item', {
    p_kind: i.kind, p_title: str(i.title, 80), p_starts: starts, p_ends: day(i.ends),
    p_time: str(i.time, 5), p_place: str(i.place, 80), p_link: str(i.link, 500), p_note: str(i.note, 300),
  })
}

export async function deleteItem(id: string) {
  return call('ikouzen_delete_item', { p_id: str(id, 40) })
}

export async function toggleSave(p: { key: string; name: string; kind: string; lat: number; lon: number }) {
  return call('ikouzen_toggle_save', { p_key: str(p.key, 20), p_name: str(p.name, 80), p_kind: str(p.kind, 12), p_lat: num(p.lat), p_lon: num(p.lon) })
}

export async function addPlan(s: { day: string; time?: string; title: string; lat?: number | null; lon?: number | null }) {
  const d = day(s.day)
  if (!d || !str(s.title, 80)) return 'invalid'
  return call('ikouzen_add_plan', { p_day: d, p_time: str(s.time, 5), p_title: str(s.title, 80), p_lat: num(s.lat), p_lon: num(s.lon) })
}

export async function deletePlan(id: string) {
  return call('ikouzen_delete_plan', { p_id: str(id, 40) })
}
