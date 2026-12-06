import { getLang, getT } from '@/lib/i18n-server'
import { LoadingScreen } from '@/components/loading-screen'

/** Shown straight away while any page is loading (the header and tab bar stay). */
export default function Loading() {
  const t = getT()
  return <LoadingScreen lang={getLang()} title={t('loading.title')} learn={t('loading.learn')} />
}
