import type { DictKey } from '@/lib/i18n'

/**
 * Feature tours (Dec 2026): short guided-arrow walkthroughs that open from a
 * "What's new" announcement ("▶ Show me how"). A step points at the element
 * with `data-testid={target}` (a target ending in "*" matches the start of a
 * test id). A `tap` step waits for the player to tap the glowing button: it
 * moves on by itself once the next step's target appears.
 */
export type TourStep = { target: string; text: DictKey; tap?: boolean }
export type Tour = { path: string; steps: TourStep[] }

export const TOURS = {
  decor: {
    path: '/aquarium',
    steps: [
      { target: 'decor-open', text: 'tour.decor1', tap: true },
      { target: 'decor-shop', text: 'tour.decor2' },
    ],
  },
  sell: {
    path: '/aquarium',
    steps: [{ target: 'aq-sell-*', text: 'tour.sell1' }],
  },
  goals: {
    path: '/dashboard',
    steps: [
      { target: 'goals-button', text: 'tour.goals1', tap: true },
      { target: 'goals-popup', text: 'tour.goals2' },
    ],
  },
  home: {
    path: '/dashboard',
    steps: [
      { target: 'home-hero', text: 'tour.home1' },
      { target: 'dash-start', text: 'tour.home2' },
      { target: 'dash-aquarium', text: 'tour.home3' },
    ],
  },
  flag: {
    path: '/aquarium',
    steps: [
      { target: 'decor-open', text: 'tour.flag1', tap: true },
      { target: 'decor-tab-flag', text: 'tour.flag2' },
      { target: 'tank-full', text: 'tour.full1' },
    ],
  },
  push: {
    path: '/settings',
    steps: [{ target: 'push-box', text: 'tour.push1' }],
  },
  species: {
    path: '/fishing',
    steps: [
      { target: 'fish-start', text: 'tour.species1' },
      { target: 'fish-collection', text: 'tour.species2' },
    ],
  },
} satisfies Record<string, Tour>

export type TourName = keyof typeof TOURS

export function isTour(name: string | null | undefined): name is TourName {
  return !!name && Object.prototype.hasOwnProperty.call(TOURS, name)
}

export function tourHref(name: TourName): string {
  return `${TOURS[name].path}?tour=${name}`
}

/** Which tour each ready-made "What's new" announcement opens (ids from the 00xx announce migrations). */
export const EVENT_TOURS: Record<string, TourName> = {
  '0e5a0041-0000-4000-8000-000000000001': 'decor',
  '0e5a0041-0000-4000-8000-000000000003': 'sell',
  '0e5a0041-0000-4000-8000-000000000004': 'goals',
  '0e5a0041-0000-4000-8000-000000000005': 'home',
  '0e5a0041-0000-4000-8000-000000000006': 'species',
  '0e5a0042-0000-4000-8000-000000000001': 'flag',
  '0e5a0044-0000-4000-8000-000000000001': 'push',
}

/** Finds a tour target on the page. */
export function findTarget(target: string): HTMLElement | null {
  const sel = target.endsWith('*') ? `[data-testid^="${target.slice(0, -1)}"]` : `[data-testid="${target}"]`
  return document.querySelector<HTMLElement>(sel)
}
