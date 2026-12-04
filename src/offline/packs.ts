import { cacheUrls, missingUrls, offlineSupported } from './offlineCache'
import { getOfflineStatus, setOfflineStatus } from './offlineStatus'

/** `offline-packs.json` (`scripts/lib/offline-packs.mjs`): ficheros de cada modo con botón «Preparar sin conexión». */
type OfflinePacks = { groups: Record<string, { files: string[]; bytes: number }>; packs: Record<string, string[]> }

let manifest: Promise<OfflinePacks | null> | null = null

function loadManifest(): Promise<OfflinePacks | null> {
  manifest ??= fetch(`${import.meta.env.BASE_URL}offline-packs.json`)
    .then((response) => (response.ok ? (response.json() as Promise<OfflinePacks>) : null))
    .catch(() => null)
  // Un fallo (sin red y sin caché) se reintenta la próxima vez.
  void manifest.then((value) => {
    if (value === null) manifest = null
  })
  return manifest
}

const packFiles = (packs: OfflinePacks, mode: string): { urls: string[]; bytes: number } => {
  const groups = (packs.packs[mode] ?? []).map((name) => packs.groups[name]).filter((group) => group !== undefined)
  return { urls: groups.flatMap((group) => group.files.map((file) => import.meta.env.BASE_URL + file)), bytes: groups.reduce((sum, group) => sum + group.bytes, 0) }
}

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
  setOfflineStatus(mode, missing.length === 0 ? { kind: 'ready' } : { kind: 'missing', bytes })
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
    setOfflineStatus(mode, { kind: 'ready' })
  } catch {
    setOfflineStatus(mode, controller.signal.aborted ? { kind: 'missing', bytes } : { kind: 'failed', bytes })
  } finally {
    downloads.delete(mode)
  }
}

export function cancelPack(mode: string): void {
  downloads.get(mode)?.abort()
}
