// Manifiesto de recursos para jugar sin conexión (DEC-123), `offline-packs.json` junto a `index.html`. Se calcula al construir (y al
// servir en desarrollo) recorriendo `public/`, así nunca se queda atrás de los sprites o la música:
// - `hashes`: huella (SHA-1, 10 hex) de cada fichero de `sprites/` y `audio/` salvo los efectos (van en el paquete base, que el
//   service worker ya versiona). Con ella la web sabe si una copia guardada está anticuada y la vuelve a pedir (`src/offline/`).
// - `groups`: carpeta, filtro (expresión regular sobre la ruta dentro de la carpeta) y bytes de cada grupo de ficheros.
// - `packs`: grupos de cada modo con «Preparar sin conexión» (ids de `ModesDialog`). Teselia y la Torre comparten grupos.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/** Música que suena en cualquier combate (último Pokémon y vida baja). */
const SHARED_MUSIC = 'last-pokemon|critical-health'

/** Grupos: carpeta de `public/` y, si hace falta, filtro sobre la ruta relativa a ella. */
const GROUPS = {
  'pwt-sprites': { dir: 'sprites/pokemon' },
  'pwt-trainers': { dir: 'sprites/trainers', pattern: '^(?!arbol/)' },
  items: { dir: 'sprites/items' },
  substitute: { dir: 'sprites/substitute' },
  'pwt-cries': { dir: 'audio/cries' },
  'pwt-music': { dir: 'audio/music', pattern: `^(gym-|champion-|rival-|victory-pwt|${SHARED_MUSIC})` },
  'unova-music': { dir: 'audio/music', pattern: `^(unova-|gym-unova|champion-unova|${SHARED_MUSIC})` },
  'emerald-sprites': { dir: 'sprites/emerald' },
  'emerald-cries': { dir: 'audio/cries-emerald' },
  'emerald-music': { dir: 'audio/music', pattern: `^(emerald-|${SHARED_MUSIC})` },
}

/** Modos con botón. El reto diario y el Árbol no tienen: el reto del día se guarda solo. */
export const PACKS = {
  'nuzlocke-hoenn': ['emerald-sprites', 'emerald-cries', 'emerald-music'],
  'nuzlocke-teselia': ['pwt-sprites', 'pwt-trainers', 'items', 'substitute', 'pwt-cries', 'unova-music'],
  tower: ['pwt-sprites', 'pwt-trainers', 'items', 'substitute', 'pwt-cries', 'pwt-music'],
}

/** Carpetas con huella: todo lo que la caché de recursos puede guardar, menos los efectos. */
const HASHED_DIRS = ['sprites', 'audio/music', 'audio/cries', 'audio/cries-emerald']

function walk(dir) {
  // Sin la carpeta (los gritos se descargan aparte, `gen:cries`), no hay ficheros.
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]))
}

/** Huella de un fichero: SHA-1 en hexadecimal, 10 caracteres (la misma que calcula `src/offline/hash.ts`). */
export const fileHash = (bytes) => createHash('sha1').update(bytes).digest('hex').slice(0, 10)

/** Calcula el manifiesto desde la carpeta `public/`. Rutas relativas a la raíz del sitio, con `/`. */
export function buildOfflinePacks(publicDir) {
  const hashes = {}
  for (const dir of HASHED_DIRS) {
    for (const file of walk(join(publicDir, dir))) {
      const path = relative(publicDir, file).split(sep).join('/')
      if (!path.split('/').some((part) => part.startsWith('.'))) hashes[path] = fileHash(readFileSync(file))
    }
  }
  const groups = {}
  for (const name of new Set(Object.values(PACKS).flat())) {
    const { dir, pattern = '' } = GROUPS[name]
    const filter = new RegExp(pattern)
    const files = Object.keys(hashes).filter((path) => path.startsWith(`${dir}/`) && filter.test(path.slice(dir.length + 1)))
    groups[name] = { dir, pattern, bytes: files.reduce((sum, path) => sum + statSync(join(publicDir, path)).size, 0) }
  }
  return { hashes, groups, packs: PACKS }
}

/** Plugin de Vite: sirve `offline-packs.json` en desarrollo (calculado una vez por arranque) y lo emite en el build. */
export function offlinePacksPlugin() {
  let publicDir = 'public'
  let served = null
  return {
    name: 'daily-pwt-offline-packs',
    configResolved(config) {
      publicDir = config.publicDir
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.split('?')[0].endsWith('/offline-packs.json')) return next()
        served ??= JSON.stringify(buildOfflinePacks(publicDir))
        res.setHeader('Content-Type', 'application/json')
        res.end(served)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'offline-packs.json', source: JSON.stringify(buildOfflinePacks(publicDir)) })
    },
  }
}
