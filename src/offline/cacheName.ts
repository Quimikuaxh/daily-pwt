/**
 * Caché de sprites y audio (DEC-123). La comparten el service worker (`runtimeCaching` de `vite.config.ts`, CacheFirst) y la página, que
 * guarda en ella lo de un modo antes de quedarse sin red (`offlineCache.ts`). Cambiar el nombre deja huérfana la caché ya descargada.
 */
export const RESOURCE_CACHE = 'daily-pwt-recursos'
