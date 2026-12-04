/**
 * `offline-packs.json` (`scripts/lib/offline-packs.mjs`, DEC-123): huella de cada sprite y audio, y qué ficheros lleva cada modo con
 * «Preparar sin conexión». Se pide una vez por carga; va en el paquete base, así que también se lee sin red.
 */
export type OfflineManifest = {
  hashes: Record<string, string>
  groups: Record<string, { dir: string; pattern: string; bytes: number }>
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

/** Ruta de una URL absoluta dentro del sitio (`sprites/…`), la clave de `hashes`. */
export function sitePath(url: string): string {
  const root = new URL(import.meta.env.BASE_URL, document.baseURI).pathname
  const { pathname } = new URL(url)
  return decodeURIComponent(pathname.startsWith(root) ? pathname.slice(root.length) : pathname.replace(/^\//, ''))
}

/** Ficheros del paquete de un modo (URLs absolutas) y lo que pesa. */
export function packFiles(packs: OfflineManifest, mode: string): { urls: string[]; bytes: number } {
  const groups = (packs.packs[mode] ?? []).map((name) => packs.groups[name]).filter((group) => group !== undefined)
  const paths = Object.keys(packs.hashes)
  const urls = groups.flatMap(({ dir, pattern }) => {
    const filter = new RegExp(pattern)
    return paths.filter((path) => path.startsWith(`${dir}/`) && filter.test(path.slice(dir.length + 1)))
  })
  const base = new URL(import.meta.env.BASE_URL, document.baseURI)
  return { urls: [...new Set(urls)].map((path) => new URL(path, base).href), bytes: groups.reduce((sum, group) => sum + group.bytes, 0) }
}
