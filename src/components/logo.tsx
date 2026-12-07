import Image from 'next/image'
import { SITE_NAME, SITE_NAME_JA } from '@/lib/constants'

/**
 * The Gakuzen brand mark (header and footer): the logo's emblem — open book,
 * cherry blossom, rays — with the name beside it. The images come from the
 * owner's logo (public/brand/: logo-mark.png = emblem, logo-full.png = the
 * whole logo, used on the home page). Tab icon, home-screen icon and the
 * link-sharing picture are src/app/favicon.ico, apple-icon.png and
 * opengraph-image.png. To change the logo, replace those files.
 *
 * `compact` (header, logged in): 学善 is left out on phones and computers
 * (and "Gakuzen" on phones narrower than 420 px), so the Start quiz, 🔔 and
 * MENU buttons or the link row still fit.
 */
export function Logo({ size = 'md', compact = false }: { size?: 'sm' | 'md'; compact?: boolean }) {
  const md = size === 'md'
  return (
    <span className="inline-flex items-center gap-2" data-testid="logo">
      <Image
        src="/brand/logo-mark.png"
        alt=""
        width={384}
        height={203}
        priority={md}
        className={md ? 'h-7 w-auto min-[375px]:h-8 sm:h-9' : 'h-7 w-auto'}
        data-testid="logo-mark"
      />
      <span className="inline-flex items-baseline gap-1.5">
        <span className={`font-heading tracking-tight text-navy ${md ? 'text-lg sm:text-xl' : 'text-base'} ${compact ? 'max-[419px]:hidden' : ''}`}>{SITE_NAME}</span>
        <span className={`text-sm text-navy/60 ${compact ? 'hidden sm:inline xl:hidden' : ''}`}>{SITE_NAME_JA}</span>
      </span>
    </span>
  )
}

/** The whole logo (emblem, 学善, Gakuzen) — the home page. */
export function FullLogo({ className = '' }: { className?: string }) {
  return (
    <Image
      src="/brand/logo-full.png"
      alt={`${SITE_NAME} ${SITE_NAME_JA}`}
      width={960}
      height={697}
      priority
      sizes="(min-width: 768px) 320px, 240px"
      className={className}
      data-testid="logo-full"
    />
  )
}
