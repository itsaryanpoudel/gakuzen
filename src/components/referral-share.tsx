'use client'

import { useState } from 'react'

/** Copy / share buttons for the referral code and link. */
export function ReferralShare({
  code,
  link,
  labels,
}: {
  code: string
  link: string
  labels: { code: string; link: string; copy: string; copied: string; share: string; shareText: string }
}) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const [canShare] = useState(() => typeof navigator !== 'undefined' && typeof navigator.share === 'function')

  async function copy(what: 'code' | 'link') {
    const text = what === 'code' ? code : link
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Older browsers: select-and-copy fallback.
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      el.remove()
    }
    setCopied(what)
    window.setTimeout(() => setCopied((c) => (c === what ? null : c)), 2000)
  }

  async function share() {
    try {
      await navigator.share({ title: 'Gakuzen', text: labels.shareText, url: link })
    } catch {
      // Cancelled — nothing to do.
    }
  }

  const btn = 'shrink-0 rounded-xl px-4 py-2 text-sm font-medium transition active:scale-[0.97]'
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{labels.code}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <p className="min-w-0 flex-1 rounded-xl bg-paper px-3 py-2 font-mono text-xl tracking-[0.25em] text-ink sm:text-2xl" data-testid="ref-code">
            {code}
          </p>
          <button type="button" onClick={() => copy('code')} className={`${btn} bg-indigo/10 text-indigo`}>
            {copied === 'code' ? `✓ ${labels.copied}` : labels.copy}
          </button>
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{labels.link}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 basis-56 break-all rounded-xl bg-paper px-3 py-2 text-sm text-ink" data-testid="ref-link">
            {link}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => copy('link')} className={`${btn} bg-indigo/10 text-indigo`}>
              {copied === 'link' ? `✓ ${labels.copied}` : labels.copy}
            </button>
            {canShare && (
              <button type="button" onClick={share} className={`${btn} bg-indigo text-white shadow-sm`}>
                {labels.share}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
