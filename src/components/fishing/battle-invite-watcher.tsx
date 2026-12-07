'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { BATTLE_INVITE_POLL_MS, type BattleInvite, type BattleInviteLabels } from '@/lib/battle'
import { battleRespondAction, myBattleInviteAction } from '@/app/actions/battle'


const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

/**
 * On every page (logged in, not View As): asks every few seconds — only
 * while the page is on screen — whether a friend has invited me to a
 * Kanji Fishing battle (migration 0032), and shows the Accept pop-up.
 * If I'm in a battle on another page, a button takes me back to it.
 */
export function BattleInviteWatcher({ labels: L }: { labels: BattleInviteLabels }) {
  const router = useRouter()
  const pathname = usePathname()
  const [invite, setInvite] = useState<BattleInvite | null>(null)
  const [left, setLeft] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dismissed = useRef(new Set<string>())
  const until = useRef(0)
  const onBattlePage = pathname?.startsWith('/fishing/battle/') ?? false

  useEffect(() => {
    if (onBattlePage) return
    let live = true
    let t = 0
    const check = async () => {
      if (document.visibilityState === 'visible') {
        const inv = await myBattleInviteAction().catch(() => null)
        if (!live) return
        if (inv && !dismissed.current.has(inv.id)) {
          setInvite((old) => (old?.id === inv.id && !inv.playing ? old : inv))
          if (!inv.playing) until.current = Date.now() + (inv.expires_in ?? 0) * 1000
        } else if (!busy) {
          setInvite((old) => (old && !old.playing && until.current > Date.now() ? old : null))
        }
      }
      if (live) t = window.setTimeout(check, BATTLE_INVITE_POLL_MS)
    }
    t = window.setTimeout(check, 1500)
    const onShow = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onShow)
    return () => {
      live = false
      window.clearTimeout(t)
      document.removeEventListener('visibilitychange', onShow)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onBattlePage])

  // the 60-second countdown on the pop-up
  useEffect(() => {
    if (!invite || invite.playing) return
    const iv = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((until.current - Date.now()) / 1000))
      setLeft(s)
      if (s <= 0) setInvite(null)
    }, 250)
    return () => window.clearInterval(iv)
  }, [invite])

  if (!invite || onBattlePage) return null

  if (invite.playing) {
    return (
      <div className="fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4" data-testid="battle-go-back">
        <button
          type="button"
          onClick={() => router.push(`/fishing/battle/${invite.id}`)}
          className="rounded-full bg-gradient-to-r from-[#7048E8] to-[#D6336C] px-5 py-3 text-sm font-black text-white shadow-xl"
        >
          ⚔️ {L.inBattle} · {L.goBack} →
        </button>
      </div>
    )
  }

  const respond = async (accept: boolean) => {
    setBusy(true)
    setError(null)
    const res = await battleRespondAction(invite.id, accept)
    setBusy(false)
    if (!accept || !res.ok) {
      if (!res.ok && accept) {
        setError(res.error)
        return
      }
      dismissed.current.add(invite.id)
      setInvite(null)
      return
    }
    dismissed.current.add(invite.id)
    setInvite(null)
    router.push(`/fishing/battle/${invite.id}`)
  }

  const close = () => {
    dismissed.current.add(invite.id)
    setInvite(null)
    setError(null)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="battle-invite-title" data-testid="battle-invite">
      <div className="motion-safe:animate-pop w-full max-w-sm overflow-hidden rounded-3xl bg-gradient-to-b from-[#3b1d6e] to-[#11699c] p-6 text-center text-white shadow-2xl">
        <p className="text-5xl" aria-hidden>
          ⚔️
        </p>
        <h2 id="battle-invite-title" className="mt-2 font-heading text-2xl">
          {L.inviteTitle}
        </h2>
        <p className="mt-2 text-base" data-testid="battle-invite-text">
          {fill(L.inviteText, { name: invite.from ?? '', level: invite.level === 'ALL' ? L.allLevels : (invite.level ?? '') })}
        </p>
        <p className="mt-1 text-sm text-white/80">{fill(L.inviteCost, { n: invite.cost ?? 10 })}</p>
        <p className="mt-2 font-mono text-sm text-[#ffd34d]" data-testid="battle-invite-left">
          {fill(L.inviteLeft, { n: left })}
        </p>
        {error && (
          <p className="mt-3 rounded-xl bg-[#ff6b6b]/30 px-3 py-2 text-sm" role="alert" data-testid="battle-invite-error">
            {error}
          </p>
        )}
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => (error ? close() : respond(false))}
            disabled={busy}
            className="flex-1 rounded-2xl bg-white/15 py-3 font-bold hover:bg-white/25 disabled:opacity-50"
            data-testid="battle-decline"
          >
            {L.decline}
          </button>
          <button
            type="button"
            onClick={() => respond(true)}
            disabled={busy || !!error}
            className="flex-[2] rounded-2xl bg-gradient-to-r from-[#ffb02e] to-[#ff6b3d] py-3 text-lg font-black shadow-lg hover:brightness-105 active:scale-95 disabled:opacity-50"
            data-testid="battle-accept"
          >
            ⚔️ {L.accept}
          </button>
        </div>
      </div>
    </div>
  )
}
