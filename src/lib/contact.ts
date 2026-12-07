/**
 * Contact Us (migration 0027): the topics a message can have, with an
 * emoji each, and the limits the database checks too.
 */
export const CONTACT_TOPICS = ['question', 'problem', 'school', 'partnership', 'other'] as const
export type ContactTopic = (typeof CONTACT_TOPICS)[number]

export const CONTACT_EMOJI: Record<ContactTopic, string> = {
  question: '❓',
  problem: '🐞',
  school: '🏫',
  partnership: '🤝',
  other: '💬',
}

export const CONTACT_LIMITS = { name: 80, email: 200, messageMin: 10, messageMax: 3000 } as const

/** Same rule as the database: something@something.something, no spaces. */
export const looksLikeEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())

export const isContactTopic = (v: unknown): v is ContactTopic => CONTACT_TOPICS.includes(v as ContactTopic)

/** One message as Admin → Messages shows it. */
export interface AdminContactMessage {
  id: number
  name: string
  email: string
  topic: ContactTopic
  message: string
  lang: 'en' | 'ja' | 'ne'
  status: 'new' | 'done'
  created_at: string
  done_at: string | null
  /** the sender's account, when they were logged in */
  username: string | null
  role: string | null
  done_by: string | null
}

export interface AdminContactList {
  counts: { new: number; done: number; all: number }
  items: AdminContactMessage[]
}
