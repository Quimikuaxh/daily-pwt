import { RESOURCE_CACHE } from './cacheName'
import { contentHash } from './hash'
import { expectedHash, loadManifest, sitePath } from './manifest'
import { offlineSupported } from './serviceWorkerReady'

/** Progreso de una descarga: recursos y bytes hechos sobre el total. */
export type CacheProgress = { done: number; total: number; bytes: number }

type CacheOptions = { onProgress?: (progress: CacheProgress) => void; signal?: AbortSignal; concurrency?: number }

/** Cabecera con la huella del contenido que se guarda junto a cada copia de la caché de recursos. */
export const HASH_HEADER = 'x-daily-pwt-hash'

/** Solo con service worker (build de producción, navegador que lo soporte): sin él la caché no se usaría al quedarse sin red. */
export { offlineSupported }

const absolute = (url: string): string => new URL(url, document.baseURI).href

/** Guarda la respuesta con su huella en la cabecera. */
async function putWithHash(cache: Cache, url: string, response: Response, bytes: ArrayBuffer, hash: string): Promise<void> {
  const headers = new Headers(response.headers)
  headers.set(HASH_HEADER, hash)
  await cache.put(url, new Response(bytes, { status: response.status, statusText: response.statusText, headers }))
}

/**
 * Si la copia guardada de `url` está al día con la huella esperada. Sin huella esperada (fichero fuera del manifiesto) basta con que
 * exista. Una copia sin cabecera (la guardó el service worker al verla) se comprueba por su contenido una vez y se le añade.
 */
async function upToDate(cache: Cache, url: string, expected: string | undefined): Promise<boolean> {
  const hit = await cache.match(url)
  if (!hit) return false
  if (expected === undefined) return true
  const stored = hit.headers.get(HASH_HEADER)
  if (stored !== null) return stored === expected
  const bytes = await hit.clone().arrayBuffer()
  const actual = await contentHash(bytes)
  if (actual !== expected) return false
  await putWithHash(cache, url, hit, bytes, actual)
  return true
}

/**
 * Guarda en la caché de recursos las URLs que falten o estén anticuadas (huella distinta de la del manifiesto, DEC-123). Lo que ya está
 * al día no se vuelve a pedir. Un fallo de red en una deja las demás seguir; al final, si alguna falló, se rechaza con el número de
 * fallos. Con `signal` abortado, para y rechaza con `AbortError`.
 */
export async function cacheUrls(urls: readonly string[], { onProgress, signal, concurrency = 6 }: CacheOptions = {}): Promise<CacheProgress> {
  const list = [...new Set(urls.map(absolute))]
  const progress: CacheProgress = { done: 0, total: list.length, bytes: 0 }
  if (!offlineSupported()) return progress
  const [cache, manifest] = await Promise.all([caches.open(RESOURCE_CACHE), loadManifest()])
  let next = 0
  let failed = 0
  const worker = async () => {
    while (next < list.length) {
      signal?.throwIfAborted()
      const url = list[next++]
      const expected = expectedHash(manifest, url)
      if (!(await upToDate(cache, url, expected))) {
        try {
          // Se quita la copia vieja antes de pedirla: el service worker sirve primero lo que haya en la caché.
          await cache.delete(url)
          const response = await fetch(url, { signal, cache: 'no-cache' })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const bytes = await response.arrayBuffer()
          await putWithHash(cache, url, response, bytes, await contentHash(bytes))
          progress.bytes += bytes.byteLength
        } catch (error) {
          if (signal?.aborted) throw error
          failed += 1
        }
      }
      // Tras cancelar, los trabajadores que aún tenían una petición en vuelo no avisan de progreso: devolverían el estado a «descargando».
      signal?.throwIfAborted()
      progress.done += 1
      onProgress?.({ ...progress })
    }
  }
  // Se espera a todos antes de fallar, para que ninguno siga escribiendo en la caché después de que el llamador dé la descarga por acabada.
  const results = await Promise.allSettled(Array.from({ length: Math.min(concurrency, list.length) }, worker))
  const rejected = results.find((result) => result.status === 'rejected')
  if (rejected) throw rejected.reason
  if (failed > 0) throw new Error(`${failed} recursos sin descargar`)
  return progress
}

/** Cuáles de las URLs faltan en la caché o están anticuadas. */
export async function missingUrls(urls: readonly string[]): Promise<string[]> {
  if (!offlineSupported()) return []
  const [cache, manifest] = await Promise.all([caches.open(RESOURCE_CACHE), loadManifest()])
  const list = [...new Set(urls.map(absolute))]
  const fresh = await Promise.all(list.map((url) => upToDate(cache, url, expectedHash(manifest, url))))
  return list.filter((_, index) => !fresh[index])
}

/**
 * Al abrir la web con red (DEC-123): todo lo guardado (lo visto, el reto del día y los modos preparados) cuya huella ya no coincide con
 * la del manifiesto de esta versión se vuelve a descargar, para que una actualización de un sprite o una pista llegue también a lo
 * guardado. Los ficheros que ya no existen se borran.
 */
export async function refreshCachedResources(): Promise<void> {
  if (!offlineSupported() || !navigator.onLine) return
  const [cache, manifest] = await Promise.all([caches.open(RESOURCE_CACHE), loadManifest()])
  if (!manifest) return
  const stale: string[] = []
  for (const request of await cache.keys()) {
    const path = sitePath(request.url)
    if (!(path in manifest.files)) {
      if (/^(sprites|audio\/(music|cries))/.test(path)) await cache.delete(request)
      continue
    }
    if (!(await upToDate(cache, request.url, manifest.files[path][0]))) stale.push(request.url)
  }
  if (stale.length) await cacheUrls(stale, { concurrency: 3 }).catch(() => undefined)
}
