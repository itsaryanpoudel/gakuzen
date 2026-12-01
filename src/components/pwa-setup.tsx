'use client'

import { useEffect } from 'react'
import '@/lib/pwa' // starts listening for Android's "can install" signal right away

/** In the root layout: registers the service worker (offline page for the installed app). */
export function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
  }, [])
  return null
}
