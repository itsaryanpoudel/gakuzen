'use client'

/**
 * Installing Gakuzen as an app. Android (Chrome, Samsung Internet, Edge)
 * offers "Install" through the beforeinstallprompt event — we keep it so our
 * own button can open it. iPhone has no such event: people use Safari's
 * Share → Add to Home Screen (instructions on /app).
 */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // show our own button instead of the browser's mini bar
    deferred = e as InstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    notify()
  })
}

export const canPromptInstall = () => deferred !== null
export function onInstallChange(f: () => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
/** Opens the browser's install dialog; true if the person installed it. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred
  if (!e) return false
  await e.prompt()
  const { outcome } = await e.userChoice
  deferred = null
  notify()
  return outcome === 'accepted'
}
/** Already running as the installed app. */
export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
/** iPhone / iPad (no install button there; Safari → Share → Add to Home Screen). */
export const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
