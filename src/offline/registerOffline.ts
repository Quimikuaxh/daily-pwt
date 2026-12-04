import { markServiceWorkerUnavailable, serviceWorkerReady } from './serviceWorkerReady'

/**
 * Jugar sin conexión (PRD §0, 04/12/2026; DEC-123): registra el service worker que genera `vite-plugin-pwa` (`sw.js`, junto a index.html).
 * Solo en el build (en desarrollo no hay `sw.js`) y en reposo, para no competir con la carga inicial. La primera visita con red guarda el
 * paquete base; la actualización es automática (la versión nueva entra al volver a abrir la web, sin recargar la página abierta).
 */
export function registerOffline(): void {
  if (import.meta.env.DEV || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const register = () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((registration) => {
      // Un navegador siempre devuelve el registro; el bloqueo de service workers de Playwright (e2e) resuelve con `undefined`.
      if (!registration) markServiceWorkerUnavailable()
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
