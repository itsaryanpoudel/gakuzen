'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

/** Removes one entry from the student's own notebook (RLS enforces ownership). */
export async function removeNotebookEntry(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) return
  const supabase = createClient()
  await supabase.from('notebook_entries').delete().eq('id', id)
  revalidatePath('/notebook')
}
