import { cookies } from 'next/headers'
import { getLang } from '@/lib/i18n-server'
import { RegisterForm } from '@/components/auth/register-form'
import { REF_COOKIE, cleanReferralCode } from '@/lib/referrals'

export default function RegisterPage({ searchParams }: { searchParams: { ref?: string } }) {
  // A referral link (/r/CODE or /register?ref=CODE) fills in the code.
  const fromLink = cleanReferralCode(searchParams.ref) || cleanReferralCode(cookies().get(REF_COOKIE)?.value)
  return <RegisterForm lang={getLang()} initialReferral={fromLink} />
}
