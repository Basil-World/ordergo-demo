'use client'

import { useEffect } from 'react'

// Registers public/sw.js in production builds only. In development a service
// worker just gets in the way of hot reload, so any left over from an older
// build is removed instead.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return

    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker.getRegistrations()
        .then((registrations) => registrations.forEach((r) => r.unregister()))
        .catch(() => {})
      return
    }

    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service worker registration failed:', error)
    })
  }, [])

  return null
}
