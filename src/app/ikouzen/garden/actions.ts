'use server'

import { revalidatePath } from 'next/cache'
import { requireStudent } from '@/lib/auth'

// ------------------------------------------------ part 3 (0052): my garden

export interface IkzMyVeg {
  id: string
  name: string
  type: 'leafy' | 'fruit' | 'root' | 'bean' | 'herb'
  pic: string
  sow: number[]
  plant: number[]
  harvest: number[]
  depth: string | null
  space: number | null
  days: number | null
  about: string | null
  tips: string | null
}
export interface IkzBed { id: string; veg: string | null; my_veg: string | null; how: 'sow' | 'plant'; started: string; place: string | null }
export interface IkzGarden { vegs: IkzMyVeg[]; beds: IkzBed[] }

const str = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)
const day = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null)
const int = (v: unknown, lo: number, hi: number) => {
  const n = Number(v)
  return v === '' || v == null || !Number.isInteger(n) || n < lo || n > hi ? null : n
}
const months = (v: unknown) =>
  Array.isArray(v) ? [...new Set(v.map(Number).filter((m) => Number.isInteger(m) && m >= 1 && m <= 12))].sort((a, b) => a - b) : []
const TYPES = ['leafy', 'fruit', 'root', 'bean', 'herb']

async function call(fn: string, args: Record<string, unknown>): Promise<{ error: string | null; data?: unknown }> {
  const { supabase } = await requireStudent()
  const { data, error } = await supabase.rpc(fn, args)
  if (error) {
    const m = error.message
    return { error: m.includes('ikz_locked') ? 'locked' : m.includes('ikz_too_many_items') ? 'too_many' : m.includes('invalid_request') ? 'invalid' : 'error' }
  }
  revalidatePath('/ikouzen', 'layout')
  return { error: null, data }
}

/** Add (no id) or change one of my vegetables. Answers its id, or an error code. */
export async function saveVeg(v: Partial<IkzMyVeg>): Promise<{ id?: string; error?: string }> {
  const name = str(v.name, 40)
  const type = String(v.type ?? '')
  const pic = String(v.pic ?? '')
  if (!name || !TYPES.includes(type) || !/^[a-z]{2,15}$/.test(pic)) return { error: 'invalid' }
  const r = await call('ikouzen_save_veg', {
    p_id: v.id && /^[0-9a-f-]{36}$/.test(v.id) ? v.id : null,
    p_name: name, p_type: type, p_pic: pic,
    p_sow: months(v.sow), p_plant: months(v.plant), p_harvest: months(v.harvest),
    p_depth: str(v.depth, 10), p_space: int(v.space, 1, 300), p_days: int(v.days, 1, 400),
    p_about: str(v.about, 300), p_tips: str(v.tips, 1000),
  })
  return r.error ? { error: r.error } : { id: String(r.data) }
}

export async function deleteVeg(id: string) {
  return (await call('ikouzen_delete_veg', { p_id: str(id, 40) })).error
}

/** Start growing: a built-in vegetable id, or "my-<uuid>" for one of mine. */
export async function addBed(b: { veg: string; how: string; started: string; place?: string }) {
  const started = day(b.started)
  const key = String(b.veg ?? '')
  const mine = key.startsWith('my-') ? key.slice(3) : null
  if (!started || (b.how !== 'sow' && b.how !== 'plant')) return 'invalid'
  if (mine ? !/^[0-9a-f-]{36}$/.test(mine) : !/^[a-z]{2,15}$/.test(key)) return 'invalid'
  return (await call('ikouzen_add_bed', {
    p_veg: mine ? null : key, p_my_veg: mine, p_how: b.how, p_started: started, p_place: str(b.place, 40),
  })).error
}

export async function deleteBed(id: string) {
  return (await call('ikouzen_delete_bed', { p_id: str(id, 40) })).error
}
