import { SITE_NAME, SITE_NAME_JA } from '@/lib/constants'

/**
 * The Gakuzen brand mark, used in the header and the footer. There is no
 * designed logo yet: when it is ready, put the image in /public (e.g.
 * logo.svg) and change only this component — every page picks it up.
 */
export function Logo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span className="inline-flex items-baseline gap-2" data-testid="logo">
      <span className={`font-heading tracking-tight text-ink ${size === 'sm' ? 'text-base' : 'text-xl'}`}>{SITE_NAME}</span>
      <span className="text-sm text-ink/50">{SITE_NAME_JA}</span>
    </span>
  )
}
