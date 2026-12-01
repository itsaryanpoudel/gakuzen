import Link from 'next/link'
import { SubmitButton } from '@/components/ui/submit-button'
import { cancelFriendRequestAction, respondFriendRequestAction, sendFriendRequestAction } from '@/app/actions/friends'

export type Relation = 'friend' | 'sent' | 'received' | 'none' | 'self'

type TT = (key: string, values?: Record<string, string | number>) => string

const pill = 'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95'

/**
 * The friend button for one person: Add friend / Request sent (Cancel) /
 * Accept · Decline / Friends ✓. `dark` = on a coloured card (My Page).
 */
export function FriendButton({
  username,
  relation,
  allow,
  back,
  t,
  dark = false,
}: {
  username: string
  relation: Relation
  allow: boolean
  back: string
  t: TT
  dark?: boolean
}) {
  const primary = dark ? `${pill} bg-white text-indigo shadow-sm hover:bg-white/90` : `${pill} bg-indigo text-white shadow-sm hover:bg-indigo/90`
  const secondary = dark
    ? `${pill} bg-white/15 text-white ring-1 ring-white/30 hover:bg-white/25`
    : `${pill} bg-white text-ink/70 ring-1 ring-sand hover:bg-sand/40`
  const hidden = (
    <>
      <input type="hidden" name="username" value={username} />
      <input type="hidden" name="back" value={back} />
    </>
  )
  if (relation === 'self') return null
  if (relation === 'friend') {
    return (
      <Link href="/friends" className={secondary} data-testid="friend-state" data-relation="friend">
        {t('friends.isFriend')}
      </Link>
    )
  }
  if (relation === 'sent') {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5" data-testid="friend-state" data-relation="sent">
        <span className={secondary}>⏳ {t('friends.requestSent')}</span>
        <form action={cancelFriendRequestAction}>
          {hidden}
          <SubmitButton className={`${pill} ${dark ? 'text-white/85 hover:text-white' : 'text-ink/50 hover:text-ink'} underline underline-offset-2`}>
            {t('friends.cancel')}
          </SubmitButton>
        </form>
      </span>
    )
  }
  if (relation === 'received') {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5" data-testid="friend-state" data-relation="received">
        <form action={respondFriendRequestAction}>
          {hidden}
          <input type="hidden" name="accept" value="1" />
          <SubmitButton className={primary}>✓ {t('friends.accept')}</SubmitButton>
        </form>
        <form action={respondFriendRequestAction}>
          {hidden}
          <input type="hidden" name="accept" value="0" />
          <SubmitButton className={secondary}>{t('friends.decline')}</SubmitButton>
        </form>
      </span>
    )
  }
  if (!allow) {
    return (
      <span className={`${secondary} opacity-80`} data-testid="friend-state" data-relation="closed">
        {t('friends.notAccepting')}
      </span>
    )
  }
  return (
    <form action={sendFriendRequestAction} data-testid="friend-state" data-relation="none">
      {hidden}
      <SubmitButton className={primary}>👋 {t('friends.add')}</SubmitButton>
    </form>
  )
}
