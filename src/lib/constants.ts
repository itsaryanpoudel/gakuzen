export const SITE_NAME = 'Gakuzen'
export const SITE_NAME_JA = '学善'
/** The owner's studio that makes Gakuzen (owner, 2026-12-31). A name, so it is not translated. */
export const STUDIO_NAME = 'Threecut Studio'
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
export const LEARNING_SECTIONS: LearningSection[] = [
  {
    slug: 'jlpt',
    name: 'JLPT Preparation',
    description:
      'Practice kanji, vocabulary and grammar across N5 to N1, or mix every level together.',
    status: 'available',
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
    status: 'available',
  },
]
