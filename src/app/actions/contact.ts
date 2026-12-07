'use server'

import { getSessionUser } from '@/lib/auth'
import { getLang } from '@/lib/i18n-server'
import { friendlyError } from '@/lib/errors'
import { CONTACT_LIMITS, isContactTopic } from '@/lib/contact'

export type ContactResult =
  | { ok: true; name: string; email: string }
  | { ok: false; error: string; field?: 'name' | 'email' | 'message' }

/**
 * Contact page (migration 0027): saves the message for the admins (Admin →
 * Messages, with a 🔔). Anyone can send, logged in or not; the database
 * checks everything again and limits how many can be sent. During View As
 * the database connection is read-only, so nothing is sent.
 */
export async function sendContactMessageAction(input: {
  name: string
  email: string
  topic: string
  message: string
  /** hidden field only bots fill in */
  website?: string
}): Promise<ContactResult> {
  const name = String(input?.name ?? '').slice(0, CONTACT_LIMITS.name + 20)
  const email = String(input?.email ?? '').slice(0, CONTACT_LIMITS.email + 20)
  const message = String(input?.message ?? '').slice(0, CONTACT_LIMITS.messageMax + 20)
  const topic = isContactTopic(input?.topic) ? input.topic : 'other'
  // A bot filled the hidden field: pretend it worked, save nothing.
  if (input?.website) return { ok: true, name: name.trim(), email: email.trim() }

  const { supabase } = await getSessionUser()
  const { error } = await supabase.rpc('send_contact_message', {
    p_name: name,
    p_email: email,
    p_topic: topic,
    p_message: message,
    p_lang: getLang(),
  })
  if (error) {
    const raw = error.message ?? ''
    const field = raw.includes('contact_invalid_name')
      ? 'name'
      : raw.includes('contact_invalid_email')
        ? 'email'
        : raw.includes('contact_message_length')
          ? 'message'
          : undefined
    return { ok: false, error: friendlyError(error), field }
  }
  return { ok: true, name: name.trim().replace(/\s+/g, ' '), email: email.trim().toLowerCase() }
}
