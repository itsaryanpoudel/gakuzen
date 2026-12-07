import type { Metadata } from 'next'
import { SITE_NAME } from '@/lib/constants'
import { getLang } from '@/lib/i18n-server'
import { getLegalTexts } from '@/lib/i18n/legal'
import { LegalPage, plainText } from '@/components/legal/legal-page'

export function generateMetadata(): Metadata {
  const doc = getLegalTexts(getLang()).privacy
  return { title: `${doc.title} — ${SITE_NAME}`, description: plainText(doc.intro) }
}

/** Privacy Policy (text: src/lib/i18n/legal). Public: no login needed. */
export default function PrivacyPage() {
  return <LegalPage kind="privacy" lang={getLang()} />
}
