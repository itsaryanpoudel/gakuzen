import { getLang } from '@/lib/i18n-server'
import { ForgotForm } from '@/components/auth/forgot-form'

export default function ForgotPasswordPage() {
  return <ForgotForm lang={getLang()} />
}
