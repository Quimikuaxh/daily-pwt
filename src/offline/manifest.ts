/**
 * `offline-packs.json` (`scripts/lib/offline-packs.mjs`, DEC-123): huella y bytes de cada sprite y audio, y qué ficheros lleva cada modo con
 * «Preparar sin conexión». Se pide una vez por carga; va en el paquete base, así que también se lee sin red.
 */
export type OfflineManifest = {
  /** Ruta dentro del sitio → [huella, bytes]. */
  files: Record<string, [hash: string, bytes: number]>
  groups: Record<string, { dir: string; pattern: string }>
  packs: Record<string, string[]>
}

let manifest: Promise<OfflineManifest | null> | null = null

export function loadManifest(): Promise<OfflineManifest | null> {
  if (!manifest) {
    const pending = fetch(`${import.meta.env.BASE_URL}offline-packs.json`)
      .then((response) => (response.ok ? (response.json() as Promise<OfflineManifest>) : null))
      .catch(() => null)
    manifest = pending
    // Un fallo (sin red y sin caché) se reintenta la próxima vez.
    void pending.then((value) => {
      if (value === null && manifest === pending) manifest = null
    })
  }
  return manifest
}

/** Ruta de una URL absoluta dentro del sitio (`sprites/…`), la clave de `files`. */
export function sitePath(url: string): string {
  const root = new URL(import.meta.env.BASE_URL, document.baseURI).pathname
  const { pathname } = new URL(url)
  return decodeURIComponent(pathname.startsWith(root) ? pathname.slice(root.length) : pathname.replace(/^\//, ''))
}

/** Ficheros del paquete de un modo (URLs absolutas) y lo que pesa. */
export function packFiles(packs: OfflineManifest, mode: string): { urls: string[]; bytes: number } {
  const groups = (packs.packs[mode] ?? []).map((name) => packs.groups[name]).filter((group) => group !== undefined)
  const paths = Object.keys(packs.files)
  const urls = groups.flatMap(({ dir, pattern }) => {
    const filter = new RegExp(pattern)
    return paths.filter((path) => path.startsWith(`${dir}/`) && filter.test(path.slice(dir.length + 1)))
  })
  const base = new URL(import.meta.env.BASE_URL, document.baseURI)
  const unique = [...new Set(urls)]
  return { urls: unique.map((path) => new URL(path, base).href), bytes: unique.reduce((sum, path) => sum + packs.files[path][1], 0) }
}

/** Huella esperada de una URL absoluta, o `undefined` si el fichero no está en el manifiesto. */
export const expectedHash = (packs: OfflineManifest | null, url: string): string | undefined => packs?.files[sitePath(url)]?.[0]

/** Lo que pesan unas URLs absolutas según el manifiesto (las que no están en él cuentan 0). */
export const urlsBytes = (packs: OfflineManifest, urls: readonly string[]): number =>
  urls.reduce((sum, url) => sum + (packs.files[sitePath(url)]?.[1] ?? 0), 0)
