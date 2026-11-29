'use server'

// Teacher actions. The database checks every time that the caller is a
// teacher who owns the class (or an admin).

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireTeacher } from '@/lib/auth'
import { friendlyError } from '@/lib/errors'
import { getT } from '@/lib/i18n-server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim()
function back(path: string, params: Record<string, string>): never {
  redirect(`${path}?${new URLSearchParams(params).toString()}`)
}

export async function createClassAction(fd: FormData) {
  const { supabase } = await requireTeacher()
  const { data, error } = await supabase.rpc('teacher_create_class', { p_name: str(fd, 'name') })
  if (error || !data) back('/teacher', { error: friendlyError(error) })
  revalidatePath('/teacher')
  back(`/teacher/classes/${data}`, { ok: getT()('teacher.created') })
}

export async function renameClassAction(fd: FormData) {
  const { supabase } = await requireTeacher()
  const id = str(fd, 'id')
  const path = `/teacher/classes/${id}`
  if (!UUID.test(id)) back('/teacher', { error: getT()('err.invalidRequest') })
  const { error } = await supabase.rpc('teacher_rename_class', { p_class: id, p_name: str(fd, 'name') })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: getT()('teacher.renamed') })
}

export async function newClassCodeAction(fd: FormData) {
  const { supabase } = await requireTeacher()
  const id = str(fd, 'id')
  const path = `/teacher/classes/${id}`
  if (!UUID.test(id)) back('/teacher', { error: getT()('err.invalidRequest') })
  const { data, error } = await supabase.rpc('teacher_new_class_code', { p_class: id })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: getT()('teacher.codeChanged', { code: String(data) }) })
}

export async function deleteClassAction(fd: FormData) {
  const { supabase } = await requireTeacher()
  const id = str(fd, 'id')
  if (!UUID.test(id) || fd.get('confirm') !== 'on') back(`/teacher/classes/${id}`, { error: getT()('err.invalidRequest') })
  const { error } = await supabase.rpc('teacher_delete_class', { p_class: id })
  if (error) back(`/teacher/classes/${id}`, { error: friendlyError(error) })
  revalidatePath('/teacher')
  back('/teacher', { ok: getT()('teacher.deleted') })
}

export async function removeStudentAction(fd: FormData) {
  const { supabase } = await requireTeacher()
  const id = str(fd, 'id')
  const student = str(fd, 'student')
  const path = `/teacher/classes/${id}`
  if (!UUID.test(id) || !UUID.test(student)) back(path, { error: getT()('err.invalidRequest') })
  const { error } = await supabase.rpc('teacher_remove_student', { p_class: id, p_student: student })
  if (error) back(path, { error: friendlyError(error) })
  revalidatePath(path)
  back(path, { ok: getT()('teacher.removed') })
}
