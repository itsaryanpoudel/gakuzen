import type { PickClass, PickStudent } from '@/components/events/audience-picker'
import type { createClient } from '@/lib/supabase/server'
import { personName } from './events'

type Supabase = ReturnType<typeof createClient>

interface ProfileRow {
  id: string
  username: string
  first_name: string | null
  last_name: string | null
}

/**
 * Classes and students for the "who is it for?" picker. Row Level Security
 * decides what comes back: admins get everyone, teachers only their own
 * classes and the students in them.
 */
export async function loadAudience(
  supabase: Supabase,
  role: 'admin' | 'teacher',
): Promise<{ classes: PickClass[]; students: PickStudent[] }> {
  const [classRes, memberRes, studentRes] = await Promise.all([
    role === 'admin' ? supabase.rpc('admin_list_classes') : supabase.rpc('teacher_classes'),
    supabase.from('class_members').select('class_id, student_id'),
    supabase.from('profiles').select('id, username, first_name, last_name').eq('role', 'student').order('username'),
  ])
  const classes = ((classRes.data ?? []) as { id: string; name: string; members: number }[]).map((c) => ({
    id: c.id,
    name: c.name,
    members: c.members,
  }))
  const className = new Map(classes.map((c) => [c.id, c.name]))
  const classesOf = new Map<string, string[]>()
  for (const m of (memberRes.data ?? []) as { class_id: string; student_id: string }[]) {
    const n = className.get(m.class_id)
    if (!n) continue
    classesOf.set(m.student_id, [...(classesOf.get(m.student_id) ?? []), n])
  }
  let profiles = (studentRes.data ?? []) as ProfileRow[]
  // Teachers: only students who are in one of their classes.
  if (role === 'teacher') profiles = profiles.filter((p) => classesOf.has(p.id))
  const students = profiles.map((p) => ({
    id: p.id,
    username: p.username,
    name: personName(p) === p.username ? '' : personName(p),
    classes: (classesOf.get(p.id) ?? []).sort().join(', '),
  }))
  return { classes, students }
}
