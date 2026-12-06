'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { LOCALES, type Lang } from '@/lib/i18n'
import { MEETING_MEMBERS_MS, MEETING_POLL_MS, type MeetingMembers, type MeetingMessage, type MeetingRoomData } from '@/lib/meetings'
import {
  deleteMeetingMessageAction,
  markMeetingReadAction,
  meetingMembersAction,
  pollMeetingAction,
  sendMeetingMessageAction,
} from '@/app/actions/meetings'

export interface MeetingChatLabels {
  allRooms: string
  people: string
  noMessages: string
  placeholder: string
  send: string
  closed: string
  you: string
  delete: string
  deleteConfirm: string
  left: string // contains {n}
  retrying: string
  manage: string
  newMessages: string
  privacy: string
  roles: Record<string, string>
  peopleN: string // contains {n}
  members: string
  onlineCount: string // contains {n}
  more: string // contains {n}
  onlineNow: string
}

// A colour per person, so it is easy to see who is talking.
const COLOURS = ['#1C7ED6', '#E8590C', '#0CA678', '#7048E8', '#D6336C', '#1098AD', '#F08C00', '#5F3DC4']
function colourFor(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0
  return COLOURS[h % COLOURS.length]
}

/** Merge new messages into the list (by id, oldest first). */
function merge(list: MeetingMessage[], more: MeetingMessage[]): MeetingMessage[] {
  if (more.length === 0) return list
  const seen = new Set(list.map((m) => m.id))
  const added = more.filter((m) => !seen.has(m.id))
  return added.length ? [...list, ...added].sort((a, b) => a.id - b.id) : list
}

/**
 * The chat in one meeting room. New messages are fetched every few seconds
 * while the page is on screen; when the admin closes the room the chat
 * stops and says so.
 */
export function MeetingChat({
  initial,
  initialMembers,
  lang,
  maxLength,
  labels,
}: {
  initial: MeetingRoomData
  /** Who is in the room (null if migration 0021 has not been run yet). */
  initialMembers: MeetingMembers | null
  lang: Lang
  maxLength: number
  labels: MeetingChatLabels
}) {
  const router = useRouter()
  const roomId = initial.room.id
  const [messages, setMessages] = useState<MeetingMessage[]>(initial.messages)
  const [ended, setEnded] = useState<string | null>(initial.room.status === 'open' ? null : labels.closed)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [members, setMembers] = useState<MeetingMembers | null>(initialMembers)
  const [showMembers, setShowMembers] = useState(false)
  const lastId = messages.length ? messages[messages.length - 1].id : 0
  const lastIdRef = useRef(lastId)
  lastIdRef.current = lastId
  const bottomRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const readRef = useRef(0)
  const refreshedRef = useRef(false)
  const pollsRef = useRef(0)

  const nearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160
  const toBottom = (smooth = true) => bottomRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' })

  // open at the newest message
  useLayoutEffect(() => {
    toBottom(false)
  }, [])

  // tell the server what has been seen (clears the red dot), then refresh the header once
  const markRead = useCallback(
    (id: number) => {
      if (id <= readRef.current || document.visibilityState !== 'visible') return
      readRef.current = id
      markMeetingReadAction(roomId, id)
        .then((ok) => {
          if (ok && !refreshedRef.current) {
            refreshedRef.current = true
            router.refresh()
          }
        })
        .catch(() => {})
    },
    [roomId, router],
  )

  useEffect(() => {
    if (!ended) markRead(lastId)
  }, [lastId, ended, markRead])

  // ask for new messages every few seconds while the page is on screen;
  // every 10th time reload the latest messages (so deleted ones disappear)
  useEffect(() => {
    if (ended) return
    let stop = false
    let busy = false
    const poll = async () => {
      if (stop || busy || document.visibilityState !== 'visible') return
      busy = true
      try {
        const full = ++pollsRef.current % 10 === 0
        const res = await pollMeetingAction(roomId, full ? 0 : lastIdRef.current)
        if (stop) return
        setOffline(false)
        if (!res.ok) {
          if (res.ended) setEnded(res.error)
          return
        }
        if (res.data.room.status !== 'open') setEnded(labels.closed)
        const fresh = res.data.messages
        const wasNear = nearBottom()
        setMessages((list) => {
          if (full) {
            // keep anything older than the reloaded window; replace the rest
            if (fresh.length === 0) return []
            return [...list.filter((m) => m.id < fresh[0].id), ...fresh]
          }
          return merge(list, fresh)
        })
        if (fresh.some((m) => m.id > lastIdRef.current)) {
          if (wasNear) setTimeout(() => toBottom(), 30)
          else setShowNew(true)
        }
      } catch {
        if (!stop) setOffline(true)
      } finally {
        busy = false
      }
    }
    const id = setInterval(poll, MEETING_POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') poll()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stop = true
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ended, roomId, labels.closed])

  // the members list (online dots) is refreshed every 30 seconds while on screen
  useEffect(() => {
    if (ended || !initialMembers) return
    let stop = false
    const load = () => {
      if (document.visibilityState !== 'visible') return
      meetingMembersAction(roomId)
        .then((res) => {
          if (!stop && res.ok) setMembers(res.data)
        })
        .catch(() => {})
    }
    const id = setInterval(load, MEETING_MEMBERS_MS)
    document.addEventListener('visibilitychange', load)
    return () => {
      stop = true
      clearInterval(id)
      document.removeEventListener('visibilitychange', load)
    }
  }, [ended, roomId, initialMembers])

  useEffect(() => {
    const onScroll = () => {
      if (nearBottom()) setShowNew(false)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // the text box grows with the message (up to about 6 lines)
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [text])

  const length = Array.from(text.trim()).length
  const tooLong = length > maxLength

  const send = async () => {
    if (sending || ended || !text.trim() || tooLong) return
    const sent = text
    setSending(true)
    setError(null)
    try {
      const res = await sendMeetingMessageAction(roomId, sent)
      if (res.ok) {
        // clear the box, unless the next message is already being typed
        setText((now) => (now === sent ? '' : now))
        setMessages((list) => merge(list, [res.data]))
        setTimeout(() => toBottom(), 30)
      } else {
        setError(res.error)
        if (res.ended) setEnded(res.error)
      }
    } catch {
      setError(labels.retrying)
    } finally {
      setSending(false)
      boxRef.current?.focus()
    }
  }

  const remove = async (m: MeetingMessage) => {
    if (!window.confirm(labels.deleteConfirm)) return
    const res = await deleteMeetingMessageAction(m.id)
    if (res.ok) setMessages((list) => list.filter((x) => x.id !== m.id))
    else setError(res.error ?? null)
  }

  const dayFmt = useMemo(
    () => new Intl.DateTimeFormat(LOCALES[lang], { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Tokyo' }),
    [lang],
  )
  const timeFmt = useMemo(
    () => new Intl.DateTimeFormat(LOCALES[lang], { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' }),
    [lang],
  )
  const roleLabel = (r: string) => labels.roles[r] ?? r.charAt(0).toUpperCase() + r.slice(1)

  const peopleText = members ? labels.peopleN.replace('{n}', String(members.total)) : labels.people

  // Who is in the room: online first (green dot), then admins, teachers, students.
  const membersList = members && (
    <div data-testid="meeting-members">
      <p className="flex items-baseline justify-between gap-2 px-2 text-xs font-bold uppercase tracking-wide text-ink/50">
        <span>
          {labels.members} ({members.total})
        </span>
        {members.online > 0 && (
          <span className="font-semibold normal-case tracking-normal text-correct">● {labels.onlineCount.replace('{n}', String(members.online))}</span>
        )}
      </p>
      <ul className="mt-2 space-y-0.5">
        {members.members.map((p) => (
          <li
            key={p.username}
            className="flex items-center gap-2.5 rounded-xl px-2 py-1.5"
            data-testid="meeting-member"
            data-username={p.username}
            data-online={p.online ? '1' : '0'}
          >
            <span
              className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase text-white"
              style={{ background: colourFor(p.username) }}
              aria-hidden
            >
              {Array.from(p.username)[0]}
              {p.online && <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-correct" />}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-ink" title={p.online ? labels.onlineNow : undefined}>
              {p.username}
              {p.me && <span className="text-ink/40"> ({labels.you})</span>}
              {p.online && <span className="sr-only"> · {labels.onlineNow}</span>}
            </span>
            {p.role !== 'student' && (
              <span
                className={`shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold ${
                  p.role === 'admin' ? 'bg-[#D9480F]/10 text-[#D9480F]' : 'bg-correct/10 text-correct'
                }`}
              >
                {roleLabel(p.role)}
              </span>
            )}
          </li>
        ))}
      </ul>
      {members.total > members.members.length && (
        <p className="mt-2 px-2 text-xs text-ink/50">{labels.more.replace('{n}', String(members.total - members.members.length))}</p>
      )}
    </div>
  )

  let lastDay = ''
  return (
    <section
      className={`mx-auto max-w-2xl px-4 pt-4 sm:px-5 sm:pt-8 ${
        members ? 'lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-6' : ''
      }`}
    >
     <div className="flex min-h-[calc(100dvh-4rem)] min-w-0 flex-col">
      <div className="rounded-2xl bg-gradient-to-br from-[#00224D] to-[#163E8F] p-4 text-white shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <Link href="/meetings" className="font-semibold text-white/80 hover:text-white">
            ← {labels.allRooms}
          </Link>
          {initial.is_admin && (
            <Link href={`/admin/meetings/${roomId}`} className="rounded-lg bg-white/15 px-2.5 py-1 font-semibold hover:bg-white/25" data-testid="meeting-manage">
              🛡️ {labels.manage}
            </Link>
          )}
        </div>
        <h1 className="mt-2 font-heading text-2xl leading-tight" data-testid="meeting-title">
          💬 {initial.room.title}
        </h1>
        {initial.room.description && <p className="mt-1 whitespace-pre-line text-sm text-white/75">{initial.room.description}</p>}
        {members ? (
          <>
            <button
              type="button"
              onClick={() => setShowMembers((v) => !v)}
              aria-expanded={showMembers}
              className="mt-2 rounded-lg text-xs text-white/70 hover:text-white lg:hidden"
              data-testid="meeting-members-toggle"
            >
              👥 {peopleText} {showMembers ? '▴' : '▾'}
            </button>
            <p className="mt-2 hidden text-xs text-white/60 lg:block">👥 {peopleText}</p>
          </>
        ) : (
          <p className="mt-2 text-xs text-white/60">👥 {peopleText}</p>
        )}
      </div>
      {members && showMembers && (
        <div className="mt-3 max-h-72 overflow-y-auto rounded-2xl bg-white p-2 shadow-sm ring-1 ring-sand lg:hidden">{membersList}</div>
      )}

      <div className="flex-1 py-4" data-testid="meeting-messages">
        {messages.length === 0 && <p className="py-10 text-center text-sm text-ink/50">{labels.noMessages}</p>}
        <ul className="space-y-2">
          {messages.map((m) => {
            const day = dayFmt.format(new Date(m.at))
            const showDay = day !== lastDay
            lastDay = day
            return (
              <li key={m.id}>
                {showDay && (
                  <p className="my-3 text-center text-[11px] font-semibold text-ink/40" suppressHydrationWarning>
                    <span className="rounded-full bg-sand/50 px-3 py-1">{day}</span>
                  </p>
                )}
                <div className={`group flex ${m.mine ? 'justify-end' : 'justify-start'} gap-2`} data-testid="meeting-message">
                  {!m.mine && (
                    <span
                      className="mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase text-white"
                      style={{ background: colourFor(m.username) }}
                      aria-hidden
                    >
                      {Array.from(m.username)[0]}
                    </span>
                  )}
                  <div className={`max-w-[80%] ${m.mine ? 'items-end' : 'items-start'} flex flex-col`}>
                    <p className={`mb-0.5 flex items-center gap-1.5 px-1 text-[11px] ${m.mine ? 'flex-row-reverse' : ''}`}>
                      <span className="font-semibold text-ink/70">{m.mine ? labels.you : m.username}</span>
                      {m.role !== 'student' && (
                        <span className={`rounded-full px-1.5 py-px text-[10px] font-bold ${m.role === 'admin' ? 'bg-[#D9480F]/10 text-[#D9480F]' : 'bg-correct/10 text-correct'}`}>
                          {roleLabel(m.role)}
                        </span>
                      )}
                      <span className="text-ink/35" suppressHydrationWarning>
                        {timeFmt.format(new Date(m.at))}
                      </span>
                    </p>
                    <div
                      className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed shadow-sm ${
                        m.mine ? 'rounded-br-md bg-indigo text-white' : 'rounded-bl-md bg-white text-ink ring-1 ring-sand'
                      }`}
                      data-testid="meeting-body"
                    >
                      {m.body}
                    </div>
                    {initial.is_admin && !ended && (
                      <button
                        type="button"
                        onClick={() => remove(m)}
                        className="mt-0.5 px-1 text-[11px] text-ink/35 hover:text-incorrect"
                        data-testid="meeting-delete"
                      >
                        🗑 {labels.delete}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        <div ref={bottomRef} />
      </div>

      {showNew && !ended && (
        <button
          type="button"
          onClick={() => {
            setShowNew(false)
            toBottom()
          }}
          className="fixed bottom-28 left-1/2 z-20 -translate-x-1/2 rounded-full bg-indigo px-4 py-2 text-sm font-semibold text-white shadow-lg"
        >
          {labels.newMessages}
        </button>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-sand/70 bg-paper/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:-mx-5 sm:px-5">
        {ended ? (
          <p className="rounded-xl bg-white px-4 py-3 text-sm text-ink/70 ring-1 ring-sand" role="status" data-testid="meeting-ended">
            🔒 {ended}
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
            className="flex items-end gap-2"
          >
            <textarea
              ref={boxRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends on computers (Shift+Enter = new line). Never while a
                // Japanese / Nepali input method is still converting, and not on phones.
                if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
                if (window.matchMedia('(pointer: coarse)').matches) return
                e.preventDefault()
                send()
              }}
              rows={1}
              placeholder={labels.placeholder}
              aria-label={labels.placeholder}
              className="input min-h-[44px] flex-1 resize-none py-2.5 leading-snug"
              data-testid="meeting-input"
            />
            <button
              type="submit"
              disabled={sending || !text.trim() || tooLong}
              className="h-11 shrink-0 rounded-xl bg-indigo px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo/90 active:scale-95 disabled:opacity-50"
              data-testid="meeting-send"
            >
              {sending ? '…' : labels.send}
            </button>
          </form>
        )}
        {!ended && length > maxLength - 200 && (
          <p className={`mt-1 text-right text-xs ${tooLong ? 'font-semibold text-incorrect' : 'text-ink/40'}`}>
            {labels.left.replace('{n}', String(maxLength - length))}
          </p>
        )}
        {error && !ended && (
          <p className="mt-1.5 text-sm text-incorrect" role="alert" data-testid="meeting-error">
            {error}
          </p>
        )}
        {offline && !ended && <p className="mt-1.5 text-xs text-ink/50">{labels.retrying}</p>}
      </div>
     </div>

      {members && (
        <aside className="sticky top-24 mt-0 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-2xl bg-white p-2 shadow-sm ring-1 ring-sand lg:block">
          {membersList}
        </aside>
      )}
    </section>
  )
}
