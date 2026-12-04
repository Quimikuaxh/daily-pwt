// Paquetes de «Preparar para jugar sin conexión» (DEC-123): qué ficheros de `public/` necesita cada modo además del paquete base del
// service worker. Se calculan al construir (y al servir en desarrollo) recorriendo `public/`, así nunca se quedan atrás de los sprites o
// la música. Resultado en `offline-packs.json`, junto a `index.html`: `{ groups: { <grupo>: { files, bytes } }, packs: { <modo>: [<grupo>] } }`.
// Los grupos se comparten entre modos (Teselia y la Torre usan los mismos sprites del PWT) para no repetir rutas en el JSON.
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/** Música que suena en cualquier combate (último Pokémon y vida baja). */
const SHARED_MUSIC = ['last-pokemon', 'critical-health']

/** Grupos: carpeta de `public/` y, si hace falta, filtro por ruta relativa a ella. */
const GROUPS = {
  'pwt-sprites': { dir: 'sprites/pokemon' },
  'pwt-trainers': { dir: 'sprites/trainers', filter: (path) => !path.startsWith('arbol/') },
  items: { dir: 'sprites/items' },
  substitute: { dir: 'sprites/substitute' },
  'pwt-cries': { dir: 'audio/cries' },
  'pwt-music': { dir: 'audio/music', filter: (path) => /^(gym-|champion-|rival-|victory-pwt)/.test(path) || SHARED_MUSIC.some((id) => path.startsWith(id)) },
  'unova-music': { dir: 'audio/music', filter: (path) => /^(unova-|gym-unova|champion-unova)/.test(path) || SHARED_MUSIC.some((id) => path.startsWith(id)) },
  'emerald-sprites': { dir: 'sprites/emerald' },
  'emerald-cries': { dir: 'audio/cries-emerald' },
  'emerald-music': { dir: 'audio/music', filter: (path) => path.startsWith('emerald-') || SHARED_MUSIC.some((id) => path.startsWith(id)) },
}

/** Modos con botón (ids de `ModesDialog`). El reto diario y el Árbol no tienen: el reto del día se guarda solo. */
export const PACKS = {
  'nuzlocke-hoenn': ['emerald-sprites', 'emerald-cries', 'emerald-music'],
  'nuzlocke-teselia': ['pwt-sprites', 'pwt-trainers', 'items', 'substitute', 'pwt-cries', 'unova-music'],
  tower: ['pwt-sprites', 'pwt-trainers', 'items', 'substitute', 'pwt-cries', 'pwt-music'],
}

function walk(dir) {
  // Sin la carpeta (los gritos se descargan aparte, `gen:cries`), el grupo queda vacío.
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]))
}

/** Calcula el manifiesto desde la carpeta `public/`. Rutas relativas a la raíz del sitio, con `/`. */
export function buildOfflinePacks(publicDir) {
  const groups = {}
  for (const name of new Set(Object.values(PACKS).flat())) {
    const { dir, filter = () => true } = GROUPS[name]
    const root = join(publicDir, dir)
    const files = walk(root)
      .map((file) => relative(root, file).split(sep).join('/'))
      .filter((path) => !path.startsWith('.') && filter(path))
      .sort()
    groups[name] = {
      files: files.map((path) => `${dir}/${path}`),
      bytes: files.reduce((sum, path) => sum + statSync(join(root, path)).size, 0),
    }
  }
  return { groups, packs: PACKS }
}

/** Plugin de Vite: sirve `offline-packs.json` en desarrollo y lo emite en el build. */
export function offlinePacksPlugin() {
  let publicDir = 'public'
  return {
    name: 'daily-pwt-offline-packs',
    configResolved(config) {
      publicDir = config.publicDir
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.split('?')[0].endsWith('/offline-packs.json')) return next()
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(buildOfflinePacks(publicDir)))
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'offline-packs.json', source: JSON.stringify(buildOfflinePacks(publicDir)) })
    },
  }
}
