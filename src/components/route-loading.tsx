import { getLang, getT } from '@/lib/i18n-server'
import { LoadingScreen } from '@/components/loading-screen'

/**
 * The loading screen while a page's data loads on first open / reload (the
 * header and tab bar stay). Used as `loading.tsx` only on everyday pages that
 * never answer "not found": a loading.tsx makes a page start sending before it
 * has decided, so admin / teacher / detail pages would answer 200 instead of 404.
 */
export default function RouteLoading() {
  const t = getT()
  return <LoadingScreen lang={getLang()} title={t('loading.title')} learn={t('loading.learn')} />
}
