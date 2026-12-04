import { useEffect, useState, useSyncExternalStore } from 'react'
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

let unavailable = false
const unavailableListeners = new Set<() => void>()

/** El registro del service worker falló (navegación privada, almacenamiento bloqueado, bloqueado en los e2e): no habrá modo sin conexión. */
export function markServiceWorkerUnavailable(): void {
  unavailable = true
  unavailableListeners.forEach((listener) => listener())
}

/**
 * `pending` mientras el service worker se instala (la primera visita tarda unos segundos: guarda el paquete base), `ready` cuando está
 * activo y `unavailable` si no lo habrá (sin soporte, `vite dev` o registro fallido).
 */
export type ServiceWorkerState = 'pending' | 'ready' | 'unavailable'

const subscribeUnavailable = (listener: () => void) => {
  unavailableListeners.add(listener)
  return () => { unavailableListeners.delete(listener) }
}
const isUnavailable = () => unavailable || !offlineSupported()

export function useServiceWorkerState(): ServiceWorkerState {
  const [ready, setReady] = useState(false)
  const missing = useSyncExternalStore(subscribeUnavailable, isUnavailable, isUnavailable)
  useEffect(() => {
    let alive = true
    void serviceWorkerReady().then(() => { if (alive) setReady(true) })
    return () => { alive = false }
  }, [])
  return ready ? 'ready' : missing ? 'unavailable' : 'pending'
}
