import { featureLock } from '@/lib/auth'
import { FeatureLock } from '@/components/feature-lock'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireStudent } from '@/lib/auth'
import { getT } from '@/lib/i18n-server'
import { JLPT_LEVELS } from '@/lib/types'
import { FLASH_DECKS, type FlashDeck, type Flashcard } from '@/lib/flashcards'
import { FlashcardSession } from '@/components/flashcard-session'

export const dynamic = 'force-dynamic'

export default async function FlashcardStudyPage({ searchParams }: { searchParams: { level?: string; deck?: string; mode?: string } }) {
  // Locked 🔒 when an admin blocked this feature for me (migration 0046)
  { const lock = await featureLock('use_flashcards'); if (lock) return <FeatureLock reason={lock.reason} /> }
  const { supabase } = await requireStudent()
  const t = getT()
  const level = searchParams.level ?? ''
  const deck = searchParams.deck as FlashDeck
  const mode = searchParams.mode === 'difficult' ? 'difficult' : 'study'
  if (!JLPT_LEVELS.includes(level as never) || !FLASH_DECKS.includes(deck)) redirect('/flashcards')
  const { data } = await supabase.rpc('my_flashcards', { p_level: level, p_deck: deck, p_mode: mode })
  const cards = (data ?? []) as Flashcard[]

  return (
    <section className="mx-auto max-w-md px-4 py-5 sm:py-8">
      {cards.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-sand">
          <p className="text-4xl" aria-hidden>
            🌤️
          </p>
          <p className="mt-3 text-sm text-ink/70" data-testid="fc-empty">
            {t('fc.empty')}
          </p>
          <Link href={`/flashcards?level=${level}`} className="mt-4 inline-block text-sm text-indigo hover:underline">
            ← {t('fc.back')}
          </Link>
        </div>
      ) : (
        <FlashcardSession
          key={cards.map((c) => c.key).join('|')}
          cards={cards}
          level={level}
          deck={deck}
          labels={{
            deck: t(`jlpt.${deck}`),
            tapToFlip: t('fc.tapToFlip'),
            again: t('fc.again'),
            known: t('fc.known'),
            progress: t('fc.progress'),
            doneTitle: t('fc.doneTitle'),
            doneBody: t('fc.doneBody'),
            more: t('fc.more'),
            back: t('fc.back'),
            backShort: t('nav.back'),
            state: {
              new: t('fc.state.new'),
              review: t('fc.state.review'),
              missed: t('fc.state.missed'),
              difficult: t('fc.state.difficult'),
            },
          }}
        />
      )}
    </section>
  )
}
