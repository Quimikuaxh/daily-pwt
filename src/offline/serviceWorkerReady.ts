import { useEffect, useState } from 'react'
import { offlineSupported } from './offlineCache'

/**
 * Resuelve cuando hay un service worker activo (DEC-123). Sin él (desarrollo, navegador sin soporte, o bloqueado como en los e2e) no
 * resuelve nunca: guardar recursos para jugar sin conexión no serviría de nada y gastaría datos.
 */
export function serviceWorkerReady(): Promise<void> {
  if (!offlineSupported()) return new Promise(() => {})
  return navigator.serviceWorker.ready.then(() => undefined)
}

/** `true` en cuanto hay un service worker activo. */
export function useServiceWorkerReady(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    void serviceWorkerReady().then(() => { if (alive) setReady(true) })
    return () => { alive = false }
  }, [])
  return ready
}
