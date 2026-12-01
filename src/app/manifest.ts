import type { MetadataRoute } from 'next'

/**
 * Makes Gakuzen installable as an app (Android: "Install app"; iPhone:
 * Share → Add to Home Screen). Served at /manifest.webmanifest and linked
 * from every page by Next.js. Icons: public/icons (scripts/brand-assets.py).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Gakuzen 学善',
    short_name: 'Gakuzen',
    description: 'Learn Japanese for the JLPT — quizzes, flashcards and your progress, in English, Japanese and Nepali.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    lang: 'en',
    categories: ['education'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Long-press the app icon on Android
    shortcuts: [
      { name: 'Start quiz', short_name: 'Quiz', url: '/jlpt', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Flashcards', short_name: 'Flashcards', url: '/flashcards', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Study Notebook', short_name: 'Notebook', url: '/notebook', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}
