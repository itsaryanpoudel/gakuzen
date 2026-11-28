export const SITE_NAME = 'Gakuzen'
export const SITE_NAME_JA = '学善'
export const SITE_TAGLINE_EN = 'Connect learning, and strive for improvement.'
export const SITE_TAGLINE_JA = '学びをつなぎ、改善を図る'

export type SectionStatus = 'available' | 'coming-soon'

export interface LearningSection {
  slug: string
  name: string
  description: string
  status: SectionStatus
}

// Flip a section to 'available' once it actually works end-to-end.
// JLPT becomes 'available' at the end of Phase 2 — not before.
export const LEARNING_SECTIONS: LearningSection[] = [
  {
    slug: 'jlpt',
    name: 'JLPT Preparation',
    description:
      'Practice vocabulary and kanji across N5 to N1, or mix every level together.',
    status: 'coming-soon',
  },
  {
    slug: 'driving-test',
    name: 'Japanese Driving Test',
    description:
      'Practice questions for the Japanese driving-license written exam.',
    status: 'coming-soon',
  },
  {
    slug: 'daily-life',
    name: 'Daily Life in Japan',
    description:
      'Practical knowledge for everyday situations, rules, and services in Japan.',
    status: 'coming-soon',
  },
]
