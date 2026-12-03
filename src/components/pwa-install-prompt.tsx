'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Download, X } from 'lucide-react'

const noSubscribe = () => () => {}

export function PWAInstallPrompt() {
  const pathname = usePathname()
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  // Read from the browser; false during server rendering.
  const isIOS = useSyncExternalStore(
    noSubscribe,
    () => /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream,
    () => false
  )
  const isStandalone = useSyncExternalStore(
    noSubscribe,
    () => window.matchMedia('(display-mode: standalone)').matches,
    () => false
  )

  useEffect(() => {

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setShowPrompt(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return

    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    setDeferredPrompt(null)
    setShowPrompt(false)
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    setDeferredPrompt(null)
  }

  if (pathname !== '/') return null

  if (isStandalone) return null

  if (isIOS) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 p-4 bg-background border rounded-lg shadow-lg md:max-w-md md:left-auto md:right-4">
        <button
          onClick={handleDismiss}
          className="absolute top-2 right-2 p-1 rounded-full hover:bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
        <h3 className="font-semibold mb-2">Install OrderGo</h3>
        <p className="text-sm text-muted-foreground mb-3">
          To install this app on your iOS device:
        </p>
        <ol className="text-sm text-muted-foreground space-y-1 mb-3">
          <li>1. Tap the Share button <span className="inline-block">⎋</span></li>
          <li>2. Scroll down and tap &ldquo;Add to Home Screen&rdquo; <span className="inline-block">➕</span></li>
          <li>3. Tap &ldquo;Add&rdquo; to confirm</li>
        </ol>
      </div>
    )
  }

  if (showPrompt && deferredPrompt) {
    return (
      <div className="fixed bottom-4 left-4 right-4 z-50 p-4 bg-background border rounded-lg shadow-lg md:max-w-md md:left-auto md:right-4">
        <button
          onClick={handleDismiss}
          className="absolute top-2 right-2 p-1 rounded-full hover:bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
        <h3 className="font-semibold mb-2">Install OrderGo</h3>
        <p className="text-sm text-muted-foreground mb-3">
          Install OrderGo on your device for quick access and a better experience.
        </p>
        <Button onClick={handleInstall} className="w-full">
          <Download className="h-4 w-4 mr-2" />
          Install App
        </Button>
      </div>
    )
  }

  return null
}
