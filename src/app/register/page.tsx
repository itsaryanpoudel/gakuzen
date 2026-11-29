import { getLang } from '@/lib/i18n-server'
import { RegisterForm } from '@/components/auth/register-form'

export default function RegisterPage() {
  return <RegisterForm lang={getLang()} />
}
