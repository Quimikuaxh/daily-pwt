import { cacheUrls, missingUrls, offlineSupported } from './offlineCache'
import { RESOURCE_CACHE } from './cacheName'
import { protectedUrls } from './dailyOffline'
import { getOfflineStatus, setOfflineStatus } from './offlineStatus'
import { loadManifest, packFiles, urlsBytes } from './manifest'

/** Modos con paquete (los que llevan botón). */
export async function packModes(): Promise<string[]> {
  const packs = await loadManifest()
  return packs ? Object.keys(packs.packs) : []
}

/** Mira si el paquete del modo ya está entero en la caché y actualiza su estado (no toca uno que se está descargando). */
export async function checkPack(mode: string): Promise<void> {
  if (!offlineSupported() || getOfflineStatus(mode).kind === 'downloading') return
  const packs = await loadManifest()
  if (!packs || !packs.packs[mode]) return
  const { urls, bytes } = packFiles(packs, mode)
  const missing = await missingUrls(urls)
  if (getOfflineStatus(mode).kind === 'downloading') return
  // Con algo ya guardado (una actualización, o una descarga a medias), el ⬇ enseña solo lo que falta.
  setOfflineStatus(mode, missing.length === 0 ? { kind: 'ready', bytes } : { kind: 'missing', bytes: urlsBytes(packs, missing) })
}

const downloads = new Map<string, AbortController>()

/** Descarga lo que falte del paquete del modo, con progreso. Se cancela con `cancelPack`. */
export async function downloadPack(mode: string): Promise<void> {
  if (downloads.has(mode)) return
  const packs = await loadManifest()
  if (!packs || !packs.packs[mode]) return
  const { urls, bytes } = packFiles(packs, mode)
  const controller = new AbortController()
  downloads.set(mode, controller)
  setOfflineStatus(mode, { kind: 'downloading', progress: 0, bytes })
  try {
    await cacheUrls(urls, { signal: controller.signal, onProgress: ({ done, total }) => setOfflineStatus(mode, { kind: 'downloading', progress: done / total, bytes }) })
    setOfflineStatus(mode, { kind: 'ready', bytes })
  } catch {
    setOfflineStatus(mode, controller.signal.aborted ? { kind: 'missing', bytes } : { kind: 'failed', bytes })
  } finally {
    downloads.delete(mode)
  }
}

export function cancelPack(mode: string): void {
  downloads.get(mode)?.abort()
}

/**
 * Borra la descarga de un modo (maqueta `docs/maquetas/sin-conexion/borrar-*.png`). Conserva lo que use otro modo que esté listo
 * (Teselia y la Torre comparten sprites y gritos) y lo del reto de hoy, que se guarda solo. Las partidas no se tocan.
 */
export async function deletePack(mode: string): Promise<void> {
  const packs = await loadManifest()
  if (!packs || !packs.packs[mode] || downloads.has(mode)) return
  const { urls, bytes } = packFiles(packs, mode)
  const keep = new Set(protectedUrls())
  for (const other of Object.keys(packs.packs)) {
    if (other !== mode && getOfflineStatus(other).kind === 'ready') packFiles(packs, other).urls.forEach((url) => keep.add(url))
  }
  const cache = await caches.open(RESOURCE_CACHE)
  await Promise.all(urls.filter((url) => !keep.has(url)).map((url) => cache.delete(url)))
  setOfflineStatus(mode, { kind: 'missing', bytes })
}
