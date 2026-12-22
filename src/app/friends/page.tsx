import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { requireStudent } from '@/lib/auth'
import { getLang, getT } from '@/lib/i18n-server'
import type { DictKey } from '@/lib/i18n'
import { friendlyError } from '@/lib/errors'
import { timeAgo } from '@/lib/labels'
import { Flag } from '@/components/flag'
import { isCountryCode } from '@/lib/countries'
import { ConfirmSubmit } from '@/components/events/confirm-submit'
import { FriendButton, type Relation } from '@/components/friends/friend-button'
import { SubmitButton } from '@/components/ui/submit-button'
import { removeFriendAction, respondFriendRequestAction, cancelFriendRequestAction } from '@/app/actions/friends'

export const dynamic = 'force-dynamic'

type Tab = 'friends' | 'requests' | 'add'
interface Card {
  username: string
  country_code: string | null
  level: number
}
interface FriendCard extends Card {
  streak: number
  studied_today: boolean
  last_active: string | null
}
interface MyFriends {
  friends: FriendCard[]
  received: (Card & { at: string })[]
  sent: (Card & { at: string })[]
  allow_requests: boolean
}

const OK_CODES = ['sent', 'accepted', 'declined', 'cancelled', 'removed', 'already_sent', 'already_friends']

/**
 * Friends (migration 0019): your friends with their progress, requests to
 * you (Accept / Decline) and the ones you sent, and username search.
 */
export default async function FriendsPage({
  searchParams,
}: {
  searchParams: { tab?: string; q?: string; ok?: string; name?: string; error?: string }
}) {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_friends'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase } = await requireStudent()
  const t = getT()
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string
  const lang = getLang()
  const tab: Tab = searchParams.tab === 'requests' || searchParams.tab === 'add' ? searchParams.tab : 'friends'
  const q = (searchParams.q ?? '').trim().slice(0, 30)
  const validQ = /^[a-zA-Z0-9_.-]{3,30}$/.test(q)

  const [{ data, error }, search] = await Promise.all([
    supabase.rpc('my_friends'),
    tab === 'add' && validQ ? supabase.rpc('search_people', { p_q: q }) : Promise.resolve(null),
  ])
  const my = (data ?? { friends: [], received: [], sent: [], allow_requests: true }) as MyFriends
  const results = (search?.data ?? []) as (Card & { relation: Relation })[]

  const here = `/friends?tab=${tab}${tab === 'add' && q ? `&q=${encodeURIComponent(q)}` : ''}`
  const okText =
    searchParams.ok && OK_CODES.includes(searchParams.ok)
      ? t(`friends.ok.${searchParams.ok}` as DictKey, { name: searchParams.name ?? '' })
      : null

  const tabLink = (key: Tab, label: string, count?: number) => (
    <Link
      href={`/friends?tab=${key}`}
      aria-current={tab === key ? 'page' : undefined}
      className={`relative flex-1 rounded-xl px-3 py-2 text-center text-sm font-semibold transition ${
        tab === key ? 'bg-white text-ink shadow-sm' : 'text-ink/60 hover:text-ink'
      }`}
      data-testid={`friends-tab-${key}`}
    >
      {label}
      {!!count && (
        <span className="ml-1.5 inline-flex min-w-[1.25rem] justify-center rounded-full bg-incorrect px-1.5 text-xs font-bold leading-5 text-white">
          {count}
        </span>
      )}
    </Link>
  )

  const who = (c: Card) => (
    <Link href={`/u/${encodeURIComponent(c.username)}`} className="flex min-w-0 items-center gap-2">
      {c.country_code && isCountryCode(c.country_code) ? (
        <Flag code={c.country_code} className="h-4 w-[1.375rem] shrink-0 rounded-sm" />
      ) : (
        <span className="h-4 w-[1.375rem] shrink-0" aria-hidden />
      )}
      <span className="truncate font-semibold text-ink hover:underline">{c.username}</span>
      <span className="shrink-0 rounded-full bg-indigo/10 px-2 py-0.5 text-[11px] font-bold text-indigo">
        ⭐ {t('rules.level')} {c.level}
      </span>
    </Link>
  )

  return (
    <section className="mx-auto max-w-2xl px-4 py-5 sm:px-5 sm:py-10 lg:max-w-6xl lg:px-6">
      <h1 className="font-heading text-3xl text-ink">👥 {t('friends.title')}</h1>
      <p className="mt-1 text-sm text-ink/60">{t('friends.intro')}</p>

      {okText && (
        <p className="mt-4 rounded-xl bg-correct/10 px-4 py-3 text-sm text-correct" role="status" data-testid="friends-ok">
          {okText}
        </p>
      )}
      {(searchParams.error || error) && (
        <p className="mt-4 rounded-xl bg-incorrect/10 px-4 py-3 text-sm text-incorrect" role="alert" data-testid="friends-error">
          {searchParams.error ?? friendlyError(error)}
        </p>
      )}

      <nav className="mt-5 flex gap-1 rounded-2xl bg-sand/40 p-1 lg:max-w-xl" aria-label={t('friends.title')}>
        {tabLink('friends', t('friends.tabFriends', { n: my.friends.length }))}
        {tabLink('requests', t('friends.tabRequests'), my.received.length)}
        {tabLink('add', t('friends.tabAdd'))}
      </nav>

      {tab === 'friends' && (
        <div className="mt-5" data-testid="friends-list">
          {my.friends.length === 0 ? (
            <p className="rounded-2xl bg-white p-5 text-sm text-ink/60 shadow-sm ring-1 ring-sand">
              {t('friends.none')}{' '}
              <Link href="/friends?tab=add" className="font-semibold text-indigo hover:underline">
                {t('friends.tabAdd')} →
              </Link>
            </p>
          ) : (
            <ul className="space-y-2.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0">
              {my.friends.map((f) => {
                const online = f.last_active && Date.now() - new Date(f.last_active).getTime() < 5 * 60 * 1000
                return (
                  <li key={f.username} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="friend-row">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {who(f)}
                        <Link
                          href={`/u/${encodeURIComponent(f.username)}#aquarium`}
                          className="shrink-0 rounded-full bg-[#E3FAFC] px-2.5 py-1 text-xs font-bold text-[#0B7285] ring-1 ring-[#99E9F2] hover:bg-[#C5F6FA]"
                          data-testid="friend-aquarium"
                        >
                          🐠 {t('friends.viewAquarium')}
                        </Link>
                      </div>
                      <form action={removeFriendAction} className="shrink-0">
                        <input type="hidden" name="username" value={f.username} />
                        <input type="hidden" name="back" value={here} />
                        <ConfirmSubmit
                          message={t('friends.removeConfirm', { name: f.username })}
                          className="rounded-lg px-2 py-1 text-xs text-ink/40 hover:bg-incorrect/5 hover:text-incorrect"
                        >
                          {t('friends.remove')}
                        </ConfirmSubmit>
                      </form>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className={f.streak > 0 ? 'font-semibold text-[#E8590C]' : 'text-ink/40'} data-testid="friend-streak">
                        🔥 {t('friends.streak', { n: f.streak })}
                      </span>
                      <span className={f.studied_today ? 'font-semibold text-correct' : 'text-ink/40'} data-testid="friend-today">
                        {f.studied_today ? t('friends.studiedToday') : t('friends.notToday')}
                      </span>
                      <Link
                        href={`/fishing?battle=${encodeURIComponent(f.username)}#battle`}
                        className="ml-auto rounded-full bg-gradient-to-r from-[#7048E8] to-[#D6336C] px-3 py-1 font-black text-white shadow-sm"
                        data-testid="friend-battle"
                      >
                        ⚔️ {t('battle.battleBtn')}
                      </Link>
                      {f.last_active && (
                        <span className={online ? 'font-semibold text-correct' : 'text-ink/50'}>
                          {online ? `● ${t('friends.activeNow')}` : t('friends.lastActive', { ago: timeAgo(f.last_active, lang) })}
                        </span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {tab === 'requests' && (
        <div className="mt-5 space-y-6 lg:grid lg:grid-cols-2 lg:gap-8 lg:space-y-0">
          <div>
            <h2 className="font-heading text-lg text-ink">{t('friends.received')}</h2>
            {my.received.length === 0 ? (
              <p className="mt-2 text-sm text-ink/50">{t('friends.noReceived')}</p>
            ) : (
              <ul className="mt-2 space-y-2.5" data-testid="friends-received">
                {my.received.map((r) => (
                  <li key={r.username} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand">
                    <div className="min-w-0">
                      {who(r)}
                      <p className="mt-1 text-xs text-ink/40">{timeAgo(r.at, lang)}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <form action={respondFriendRequestAction}>
                        <input type="hidden" name="username" value={r.username} />
                        <input type="hidden" name="back" value={here} />
                        <input type="hidden" name="accept" value="1" />
                        <SubmitButton className="rounded-xl bg-indigo px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo/90 active:scale-95">
                          ✓ {t('friends.accept')}
                        </SubmitButton>
                      </form>
                      <form action={respondFriendRequestAction}>
                        <input type="hidden" name="username" value={r.username} />
                        <input type="hidden" name="back" value={here} />
                        <input type="hidden" name="accept" value="0" />
                        <SubmitButton className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-ink/70 ring-1 ring-sand transition hover:bg-sand/40 active:scale-95">
                          {t('friends.decline')}
                        </SubmitButton>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h2 className="font-heading text-lg text-ink">{t('friends.sent')}</h2>
            {my.sent.length === 0 ? (
              <p className="mt-2 text-sm text-ink/50">{t('friends.noSent')}</p>
            ) : (
              <ul className="mt-2 space-y-2.5" data-testid="friends-sent">
                {my.sent.map((r) => (
                  <li key={r.username} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand">
                    <div className="min-w-0">
                      {who(r)}
                      <p className="mt-1 text-xs text-ink/40">⏳ {t('friends.waiting')}</p>
                    </div>
                    <form action={cancelFriendRequestAction} className="shrink-0">
                      <input type="hidden" name="username" value={r.username} />
                      <input type="hidden" name="back" value={here} />
                      <SubmitButton className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-ink/70 ring-1 ring-sand transition hover:bg-sand/40 active:scale-95">
                        {t('friends.cancel')}
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'add' && (
        <div className="mt-5">
          <form action="/friends" method="get" className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand lg:max-w-xl">
            <input type="hidden" name="tab" value="add" />
            <label className="block">
              <span className="mb-1.5 block text-sm text-ink/70">{t('friends.searchLabel')}</span>
              <span className="flex gap-2">
                <input
                  name="q"
                  defaultValue={q}
                  placeholder={t('friends.searchPlaceholder')}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  minLength={3}
                  maxLength={30}
                  required
                  className="input min-w-0 flex-1"
                  data-testid="friends-search"
                />
                <button type="submit" className="shrink-0 rounded-xl bg-indigo px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo/90 active:scale-95">
                  {t('friends.search')}
                </button>
              </span>
            </label>
            <p className="mt-2 text-xs text-ink/50">{t('friends.searchHelp')}</p>
          </form>

          {q && !validQ && <p className="mt-4 text-sm text-incorrect">{t('friends.searchShort')}</p>}
          {search?.error && <p className="mt-4 text-sm text-incorrect">{friendlyError(search.error)}</p>}
          {validQ && search && !search.error && results.length === 0 && (
            <p className="mt-4 text-sm text-ink/60" data-testid="friends-no-results">
              {t('friends.noResults')}
            </p>
          )}
          {results.length > 0 && (
            <ul className="mt-4 space-y-2.5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0" data-testid="friends-results">
              {results.map((r) => (
                <li key={r.username} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand">
                  {who(r)}
                  <FriendButton username={r.username} relation={r.relation} allow back={here} t={tt} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
