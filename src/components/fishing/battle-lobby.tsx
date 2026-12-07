'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Flag } from '@/components/flag'
import { isCountryCode } from '@/lib/countries'
import { kg } from '@/lib/fishing'
import { BATTLE_LEVELS, type BattleFriend, type BattleHistory, type BattleLevel, type BattleLobbyLabels } from '@/lib/battle'
import { battleFriendsAction, battleInviteAction, myBattlesAction } from '@/app/actions/battle'


const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

/**
 * "⚔️ Battle a friend" on the Kanji Fishing page (migration 0032): pick a
 * level, invite a friend who is online, and the battle history.
 * `?battle=username` puts that friend at the top.
 */
export function BattleLobby({
  labels: L,
  cost,
  canPlay,
  pick,
}: {
  labels: BattleLobbyLabels
  cost: number
  /** I have Kanji Fishing access */
  canPlay: boolean
  pick?: string
}) {
  const router = useRouter()
  const [friends, setFriends] = useState<BattleFriend[] | null>(null)
  const [history, setHistory] = useState<BattleHistory | null>(null)
  const [level, setLevel] = useState<BattleLevel>('ALL')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    const load = async () => {
      const [f, h] = await Promise.all([battleFriendsAction(), myBattlesAction()])
      if (!live) return
      setFriends(f.ok ? f.data ?? [] : [])
      if (h.ok) setHistory(h.data)
    }
    load()
    // who is online changes: look again every 20 s
    const iv = window.setInterval(() => {
      if (document.visibilityState === 'visible') battleFriendsAction().then((f) => live && f.ok && setFriends(f.data ?? []))
    }, 20_000)
    return () => {
      live = false
      window.clearInterval(iv)
    }
  }, [])

  const invite = async (username: string) => {
    setBusy(username)
    setError(null)
    const res = await battleInviteAction(username, level)
    if (res.ok) {
      router.push(`/fishing/battle/${res.data}`)
      return
    }
    setBusy(null)
    setError(res.error)
  }

  const list = friends
    ? [...friends].sort((a, b) => (a.username === pick ? -1 : b.username === pick ? 1 : 0))
    : null

  return (
    <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand" data-testid="battle-lobby" id="battle">
      <h2 className="font-heading text-lg text-ink">⚔️ {L.lobbyTitle}</h2>
      <p className="mt-0.5 text-sm text-ink/65">{fill(L.lobbyIntro, { n: cost })}</p>

      {!canPlay ? (
        <p className="mt-3 rounded-xl bg-sand/50 px-3 py-2 text-sm text-ink/70" data-testid="battle-need-access">
          {L.needAccess}
        </p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label={L.level}>
            <span className="mr-1 text-xs font-bold text-ink/55">{L.level}</span>
            {BATTLE_LEVELS.map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevel(lv)}
                aria-pressed={level === lv}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${level === lv ? 'bg-indigo text-white' : 'bg-sand/60 text-ink/70 hover:bg-sand'}`}
                data-testid={`battle-level-${lv}`}
              >
                {lv === 'ALL' ? L.allLevels : lv}
              </button>
            ))}
          </div>

          {list === null ? (
            <p className="mt-3 text-sm text-ink/50">{L.loading}</p>
          ) : list.length === 0 ? (
            <p className="mt-3 text-sm text-ink/60" data-testid="battle-no-friends">
              {L.noFriends}{' '}
              <Link href="/friends" className="font-semibold text-indigo hover:underline">
                {L.findFriends} →
              </Link>
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {list.map((f) => {
                const ok = f.online && f.can_fish
                return (
                  <li
                    key={f.username}
                    className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm ${f.username === pick ? 'bg-indigo/10' : ''}`}
                    data-testid="battle-friend"
                    data-username={f.username}
                  >
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${f.online ? 'bg-[#2fb36a]' : 'bg-ink/20'}`} aria-hidden />
                    {f.country_code && isCountryCode(f.country_code) ? <Flag code={f.country_code} className="h-3.5 w-5 shrink-0 rounded-sm" /> : <span className="w-5" />}
                    <span className="min-w-0 flex-1 truncate font-semibold text-ink">{f.username}</span>
                    <span className="text-xs text-ink/50">{!f.can_fish ? L.cantFish : f.online ? L.online : L.offline}</span>
                    <button
                      type="button"
                      onClick={() => invite(f.username)}
                      disabled={!ok || busy !== null}
                      className="rounded-full bg-gradient-to-r from-[#7048E8] to-[#D6336C] px-3 py-1.5 text-xs font-black text-white shadow disabled:opacity-40"
                      data-testid={`battle-invite-${f.username}`}
                    >
                      {busy === f.username ? L.inviting : `⚔️ ${L.battleBtn}`}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {error && (
            <p className="mt-2 rounded-xl bg-incorrect/10 px-3 py-2 text-sm text-incorrect" role="alert" data-testid="battle-lobby-error">
              {error}
            </p>
          )}
        </>
      )}

      {history && history.played > 0 && (
        <div className="mt-4 border-t border-sand pt-3" data-testid="battle-history">
          <h3 className="text-sm font-bold text-ink">{L.historyTitle}</h3>
          <p className="text-xs text-ink/60" data-testid="battle-history-line">
            {fill(L.historyLine, { w: history.wins, l: history.played - history.wins - history.draws, d: history.draws })}
          </p>
          <ul className="mt-2 space-y-1">
            {history.list.map((b) => (
              <li key={b.id} className="flex items-center gap-2 text-sm" data-testid="battle-history-row">
                <span
                  className={`w-14 shrink-0 rounded-full px-2 py-0.5 text-center text-[11px] font-black ${
                    b.result === 'win' ? 'bg-[#ffd34d]/40 text-[#7a5200]' : b.result === 'draw' ? 'bg-sand text-ink/70' : 'bg-ink/10 text-ink/60'
                  }`}
                >
                  {b.result === 'win' ? L.resWin : b.result === 'draw' ? L.resDraw : L.resLoss}
                </span>
                <span className="min-w-0 flex-1 truncate text-ink">
                  {b.opponent ?? '—'}
                  <span className="text-xs text-ink/45">
                    {' '}
                    · {b.level === 'ALL' ? L.allLevels : b.level}
                    {b.forfeit ? ` · ${L.left}` : ''}
                  </span>
                </span>
                <span className="font-heading text-xs text-ink/70">
                  {kg(b.my_kg)} – {kg(b.their_kg)} kg
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
