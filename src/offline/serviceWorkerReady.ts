import { useEffect, useState } from 'react'
/**
 * Hay caché y service worker (y no es `vite dev`). Vive aquí y no en `offlineCache.ts` para que la carga inicial no arrastre ese módulo
 * (con el manifiesto y la huella): se importa dinámicamente cuando el service worker está listo (presupuesto de E2E-21).
 */
export const offlineSupported = (): boolean =>
  !import.meta.env.DEV && typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator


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
