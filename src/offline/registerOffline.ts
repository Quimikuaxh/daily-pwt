import { markServiceWorkerUnavailable, serviceWorkerReady } from './serviceWorkerReady'
import { watchController, watchUpdates } from './swUpdate'

/**
 * Jugar sin conexión (PRD §0, 04/12/2026; DEC-123): registra el service worker que genera `vite-plugin-pwa` (`sw.js`, junto a index.html).
 * Solo en el build (en desarrollo no hay `sw.js`) y en reposo, para no competir con la carga inicial. La primera visita con red guarda el
 * paquete base; la actualización es automática y no recarga la página abierta. La página va primero a la red (DEC-134): con conexión, cada
 * apertura trae la versión publicada; lo guardado se usa sin red o si la red tarda.
 */
export function registerOffline(): void {
  if (import.meta.env.DEV || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  // Si ya había uno al mando al abrir, la página corre su versión y lo que se instale ahora es otra (DEC-129, `swUpdate.ts`).
  const wasControlled = navigator.serviceWorker.controller !== null
  watchController(navigator.serviceWorker)
  const register = () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((registration) => {
      // Un navegador siempre devuelve el registro; el bloqueo de service workers de Playwright (e2e) resuelve con `undefined`.
      if (!registration) return markServiceWorkerUnavailable()
      watchUpdates(registration, wasControlled)
    }, () => {
      // Sin service worker (navegación privada, almacenamiento bloqueado…) la web funciona igual, solo que sin modo sin conexión: Modos
      // quita la columna, que hasta ahora salía en gris.
      markServiceWorkerUnavailable()
    })
  }
  // Con el service worker activo y en reposo, lo guardado que haya cambiado en esta versión se vuelve a pedir (huellas del manifiesto).
  void serviceWorkerReady().then(() => {
    const refresh = () => void import('./offlineCache').then(({ refreshCachedResources }) => refreshCachedResources()).catch(() => undefined)
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(refresh, { timeout: 10_000 })
    else window.setTimeout(refresh, 3000)
  })
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}
