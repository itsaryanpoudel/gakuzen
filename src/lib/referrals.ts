// Referral helpers shared by the registration page, the /r/CODE link and
// the Referrals page.

export const REF_COOKIE = 'gk_ref'

/** A referral code in its stored form (8 letters/digits, upper case), or ''. */
export function cleanReferralCode(value: string | null | undefined): string {
  const v = (value ?? '').trim().toUpperCase()
  return /^[A-Z2-9]{8}$/.test(v) ? v : ''
}
