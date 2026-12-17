'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { makeT, type Lang } from '@/lib/i18n'
import { unlockIkouzen } from '@/app/ikouzen/actions'

const ERR: Record<string, 'ikz.gateWrong' | 'ikz.gateTooMany' | 'ikz.gateNotSet'> = {
  ikz_wrong: 'ikz.gateWrong',
  ikz_too_many: 'ikz.gateTooMany',
  ikz_not_set: 'ikz.gateNotSet',
}

/** The shared-password screen (also shown when the 0050 SQL is not run yet). */
export function IkouzenGate({ lang, passwordSet = true, notReady = false }: { lang: Lang; passwordSet?: boolean; notReady?: boolean }) {
  const t = makeT(lang)
  const router = useRouter()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState<string | null>(notReady ? 'Ikouzen is not ready yet (database update 0050).' : passwordSet ? null : t('ikz.gateNotSet'))
  const [busy, start] = useTransition()
  return (
    <div className="ikz ikz-gate" data-testid="ikz-gate">
      <div className="ikz-gatebox">
        <img src="/ikouzen/icon-192.png" alt="" width={72} height={72} className="ikz-gateicon" />
        <h1>Ikouzen <span>行こう善</span></h1>
        <p>{t('ikz.gateHelp')}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            start(async () => {
              const r = await unlockIkouzen(pw)
              if (r === null) router.refresh()
              else setErr(t(ERR[r] ?? 'ikz.gateWrong'))
            })
          }}
        >
          <input
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder={t('ikz.gatePlaceholder')}
            maxLength={64}
            autoComplete="current-password"
            data-testid="ikz-pw"
            disabled={notReady}
          />
          <button type="submit" disabled={busy || !pw.trim() || notReady} data-testid="ikz-open">
            {busy ? '…' : t('ikz.gateEnter')}
          </button>
        </form>
        {err ? <p className="ikz-err" role="alert" data-testid="ikz-gate-err">{err}</p> : null}
      </div>
    </div>
  )
}
