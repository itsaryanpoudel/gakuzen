import { getLang } from '@/lib/i18n-server'
import { LoginForm } from '@/components/auth/login-form'

export default function LoginPage() {
  return <LoginForm lang={getLang()} />
}
