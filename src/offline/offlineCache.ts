import { RESOURCE_CACHE } from './cacheName'

/** Progreso de una descarga: recursos y bytes hechos sobre el total. */
export type CacheProgress = { done: number; total: number; bytes: number }

type CacheOptions = { onProgress?: (progress: CacheProgress) => void; signal?: AbortSignal; concurrency?: number }

/** Solo con service worker (build de producción, navegador que lo soporte): sin él la caché no se usaría al quedarse sin red. */
export const offlineSupported = (): boolean =>
  !import.meta.env.DEV && typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator

const absolute = (url: string): string => new URL(url, document.baseURI).href

/**
 * Guarda en la caché de recursos las URLs que falten (DEC-123). Lo que ya está no se vuelve a pedir. Un fallo de red en una deja las
 * demás seguir; al final, si alguna falló, se rechaza con el número de fallos. Con `signal` abortado, para y rechaza con `AbortError`.
 */
export async function cacheUrls(urls: readonly string[], { onProgress, signal, concurrency = 6 }: CacheOptions = {}): Promise<CacheProgress> {
  const list = [...new Set(urls.map(absolute))]
  const progress: CacheProgress = { done: 0, total: list.length, bytes: 0 }
  if (!offlineSupported()) return progress
  const cache = await caches.open(RESOURCE_CACHE)
  let next = 0
  let failed = 0
  const worker = async () => {
    while (next < list.length) {
      signal?.throwIfAborted()
      const url = list[next++]
      const hit = await cache.match(url)
      if (!hit) {
        try {
          const response = await fetch(url, { signal })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const body = await response.clone().arrayBuffer()
          await cache.put(url, response)
          progress.bytes += body.byteLength
        } catch (error) {
          if (signal?.aborted) throw error
          failed += 1
        }
      }
      progress.done += 1
      onProgress?.({ ...progress })
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, worker))
  if (failed > 0) throw new Error(`${failed} recursos sin descargar`)
  return progress
}

/** Cuáles de las URLs faltan en la caché. */
export async function missingUrls(urls: readonly string[]): Promise<string[]> {
  if (!offlineSupported()) return []
  const cache = await caches.open(RESOURCE_CACHE)
  const list = [...new Set(urls.map(absolute))]
  const present = await Promise.all(list.map((url) => cache.match(url).then(Boolean)))
  return list.filter((_, index) => !present[index])
}
