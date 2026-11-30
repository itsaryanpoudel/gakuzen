'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'
import { LOCALES, makeT, type Lang } from '@/lib/i18n'
import { searchPeopleAction } from '@/app/actions/people'
import { Flag } from '@/components/flag'
import { RoleChip } from './role-chip'

export interface PeoplePerson {
  id: string
  username: string
  first_name: string | null
  last_name: string | null
  role: string
  role_name: string | null
  status: string
  country_code: string | null
  joined_at: string
  last_seen_at: string | null
  quizzes: number
}
export interface PeopleData {
  counts: Record<string, number>
  roles: { key: string; name: string }[]
  total: number
  items: PeoplePerson[]
  has_more: boolean
  tab: string
  q: string | null
  offset: number
  scope: 'all' | 'classes'
}

const TAB_KEY: Record<string, string> = { student: 'sd.pp.tab.student', teacher: 'sd.pp.tab.teacher', admin: 'sd.pp.tab.admin' }

/**
 * Dashboard → People: everyone the viewer may see, in tabs (All / one per
 * role) with a search bar, most recently seen first, 20 at a time.
 * Admins: everyone (links to Admin → Students). Other roles: the students
 * in their own classes (links to the teacher's student page).
 */
export function PeopleBox({ initial, lang }: { initial: PeopleData; lang: Lang }) {
  const t = makeT(lang) as unknown as (k: string, v?: Record<string, string | number>) => string
  const [data, setData] = useState(initial)
  const [items, setItems] = useState(initial.items)
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [pending, start] = useTransition()
  const first = useRef(true)
  const isAdmin = initial.scope === 'all'
  const now = Date.now()

  // New tab or search (typing waits a moment) → ask the server.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const id = setTimeout(
      () =>
        start(async () => {
          const res = await searchPeopleAction(tab, q.trim(), 0)
          if (res) {
            setData(res)
            setItems(res.items)
          }
        }),
      q ? 300 : 0,
    )
    return () => clearTimeout(id)
  }, [tab, q])

  const more = () =>
    start(async () => {
      const res = await searchPeopleAction(tab, q.trim(), items.length)
      if (res) {
        setData(res)
        setItems((old) => [...old, ...res.items])
      }
    })

  const seen = (iso: string | null) => {
    if (!iso) return { text: t('sd.pp.never'), online: false }
    const m = Math.round((now - new Date(iso).getTime()) / 60000)
    if (m < 5) return { text: t('sd.pp.onlineNow'), online: true }
    const ago = m < 60 ? t('sd.ago.m', { n: m }) : m < 1440 ? t('sd.ago.h', { n: Math.floor(m / 60) }) : t('sd.ago.d', { n: Math.floor(m / 1440) })
    return { text: t('sd.pp.seen', { ago }), online: false }
  }
  const tabs = [{ key: 'all', label: t('sd.pp.all') }, ...data.roles.map((r) => ({ key: r.key, label: TAB_KEY[r.key] ? t(TAB_KEY[r.key]) : r.name }))]

  return (
    <div>
      <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label={t('sd.people')}>
        {tabs.map((x) => (
          <button
            key={x.key}
            type="button"
            role="tab"
            aria-selected={tab === x.key}
            onClick={() => setTab(x.key)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition ${
              tab === x.key ? 'bg-navy text-white' : 'bg-paper text-ink/70 hover:bg-sand/50'
            }`}
            data-testid={`pp-tab-${x.key}`}
          >
            {x.label}
            <span className={`rounded-full px-1.5 text-[10px] ${tab === x.key ? 'bg-white/20' : 'bg-white text-ink/50'}`}>{data.counts[x.key] ?? 0}</span>
          </button>
        ))}
      </div>
      <label className="relative mt-1.5 block">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[13px] text-ink/40" aria-hidden>
          🔍
        </span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value.slice(0, 60))}
          placeholder={t('sd.search')}
          aria-label={t('sd.search')}
          className="w-full rounded-xl border border-sand bg-white py-1.5 pl-8 pr-3 text-[13px] outline-none focus:border-indigo focus:ring-2 focus:ring-indigo/20"
          data-testid="pp-search"
        />
      </label>

      <ul className={`mt-1.5 max-h-[26rem] divide-y divide-sand/50 overflow-y-auto transition-opacity ${pending ? 'opacity-50' : ''}`} data-testid="pp-list">
        {items.map((p) => {
          const s = seen(p.last_seen_at)
          const name = [p.first_name, p.last_name].filter(Boolean).join(' ')
          return (
            <li key={p.id}>
              <Link
                href={isAdmin ? `/admin/students/${p.id}` : `/teacher/students/${p.id}`}
                className="flex items-center gap-2 py-1.5 text-[12px] hover:bg-paper/60"
                data-testid="pp-row"
                data-role={p.role}
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${s.online ? 'bg-correct' : 'bg-sand'}`} aria-hidden />
                {p.country_code && <Flag code={p.country_code} className="h-3 w-4" lazy />}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <b className="truncate font-semibold text-ink">{p.username}</b>
                    <RoleChip role={p.role} name={p.role_name} t={t} />
                    {p.status === 'suspended' && (
                      <span className="shrink-0 rounded-full bg-sun/15 px-1.5 text-[10px] font-bold text-[#B7791F]">{t('sd.pp.suspended')}</span>
                    )}
                  </span>
                  <span className="truncate text-[10.5px] text-ink/45">
                    {name && `${name} · `}
                    {t('sd.pp.joined', {
                      date: new Date(p.joined_at).toLocaleDateString(LOCALES[lang], { timeZone: 'Asia/Tokyo', day: 'numeric', month: 'short', year: 'numeric' }),
                    })}
                    {' · '}
                    {t('sd.pp.quizzes', { n: p.quizzes })}
                  </span>
                </span>
                <span className={`shrink-0 text-[10.5px] ${s.online ? 'font-bold text-correct' : 'text-ink/40'}`}>{s.text}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      {items.length === 0 && <p className="py-2 text-xs text-ink/50">{t('sd.pp.none')}</p>}
      <div className="mt-1 flex items-center justify-between text-[11px] text-ink/45">
        <span data-testid="pp-total">{t('sd.pp.shown', { n: items.length, total: data.total })}</span>
        {data.has_more && (
          <button type="button" onClick={more} disabled={pending} className="font-semibold text-indigo hover:underline" data-testid="pp-more">
            {t('sd.pp.more')}
          </button>
        )}
      </div>
    </div>
  )
}
