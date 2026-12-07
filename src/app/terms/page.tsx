import type { Metadata } from 'next'
import { SITE_NAME } from '@/lib/constants'
import { getLang } from '@/lib/i18n-server'
import { getLegalTexts } from '@/lib/i18n/legal'
import { LegalPage, plainText } from '@/components/legal/legal-page'

export function generateMetadata(): Metadata {
  const doc = getLegalTexts(getLang()).terms
  return { title: `${doc.title} — ${SITE_NAME}`, description: plainText(doc.intro) }
}

/** Terms and Conditions (text: src/lib/i18n/legal). Public: no login needed. */
export default function TermsPage() {
  return <LegalPage kind="terms" lang={getLang()} />
}
