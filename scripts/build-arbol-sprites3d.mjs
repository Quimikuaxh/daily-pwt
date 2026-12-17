/** Publicación offline de los renders USUM. Nunca escribe en la caché de origen. */
import { readFileSync, mkdirSync, existsSync, writeFileSync, readdirSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fromRoot } from './lib/paths.mjs'
import { readPool } from './lib/model-pool.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback
const fixed = args.includes('--fijos')
const batch = fixed ? 'arbol3d-fijo' : 'arbol3d'
const source = resolve(option('--origen', fromRoot(fixed ? 'scripts/.cache/arbol/frontales/todo' : 'scripts/.cache/arbol/sprites3d')))
const models = resolve(option('--modelos', fixed ? fromRoot('scripts/.cache/arbol/models/manifest-frontales.json') : join(dirname(source), 'models/manifest.json')))
const output = fromRoot(`public/sprites/${batch}`)
const check = args.includes('--comprobar')
const workers = Number(option('--procesos', '4'))
if (!Number.isInteger(workers) || workers < 1 || workers > 8) throw new Error('--procesos debe estar entre 1 y 8')
// --solo id1,id2: recodifica solo esos ids y conserva tal cual el resto del lote publicado.
// Las cachés de render no reproducen byte a byte todo lo publicado: sin --solo se recodificaría el lote entero.
const only = option('--solo') ? new Set(option('--solo').split(',').filter(Boolean)) : null
if (only && check) throw new Error('--solo no se combina con --comprobar')
const targets = readPool()
const manifest = JSON.parse(readFileSync(models, 'utf8'))
// Defectos visuales acreditados aunque el extractor marque estos modelos como ok.
const rejected = new Set(['vivillon', 'pheromosa', 'torkoal', 'sina'])
const wanted = new Set(fixed ? targets.requirements.map(s => s.id) : [...targets.requirements.map(s => s.id), ...targets.trainers])
const animated = fixed ? JSON.parse(readFileSync(fromRoot('src/generated/arbol/sprites3d.json'), 'utf8')) : {}
const jobs = [], fallback = []
const previousManifest = existsSync(join(output, 'manifest.json')) ? JSON.parse(readFileSync(join(output, 'manifest.json'), 'utf8')) : { sprites: [], fallback: [] }
const publishedBefore = Object.assign(new Set(previousManifest.sprites.map(s => s.name)), { fallback: previousManifest.fallback })
const previousFallback = fixed ? JSON.parse(readFileSync(fromRoot('public/sprites/arbol3d/manifest.json'), 'utf8')).fallback : []
for (const model of manifest.models.filter(m => wanted.has(m.id)).sort((a, b) => a.id.localeCompare(b.id))) {
  if (fixed && animated[`${model.id}-front`]) continue
  // El lote fijo procede del render --include-doubtful solicitado; conserva sus variantes.
  if (!(model.status === 'ok' || (fixed && model.status === 'dudoso')) || rejected.has(model.id)) {
    fallback.push({ id: model.id, reason: rejected.has(model.id) ? (model.id === 'sina' ? 'Identidad rechazada: tr0105_00 no es Sina; conservar sprite 2D' : 'Defecto visual pendiente (model-validation.json)') : model.reason, status: model.status })
    continue
  }
  for (const side of (fixed ? ['front'] : model.sides)) {
    const name = `${model.id}-${side}`
    const keep = only && !only.has(model.id)
    if (keep && !publishedBefore.has(name)) {
      const row = publishedBefore.fallback.find(r => r.id === model.id && (r.side ?? side) === side)
      if (!row) throw new Error(`--solo: ${name} no estaba publicado ni en fallback`)
      fallback.push(row)
      continue
    }
    if (!keep && !existsSync(join(source, `${name}.sprite.json`))) {
      fallback.push({ id: model.id, side, reason: 'Render ausente en la caché', status: 'missing' })
      continue
    }
    jobs.push({ id: model.id, side, name, kind: model.kind, source: model.source, ...(fixed ? { static: true } : {}), ...(keep ? { keep: true } : {}) })
  }
}
if (only) for (const id of only) if (!jobs.some(job => job.id === id && !job.keep)) throw new Error(`--solo: ${id} no está en el lote`)
const covered = new Set(manifest.models.map(m => m.id))
for (const id of wanted) {
  if (covered.has(id) || (fixed && animated[`${id}-front`])) continue
  const excluded = previousFallback.find(row => row.id === id)
  if (!excluded) throw new Error(`Id sin modelo ni exclusión: ${id}`)
  fallback.push(excluded)
}
if (!check) mkdirSync(output, { recursive: true })
console.log(`Origen: ${source}; ${jobs.length} sprites seleccionados; ${fallback.length} fallbacks`)
// Pasa el plan en argumentos acotados: --comprobar no escribe ni requiere caché escribible.
const plan = JSON.stringify({ jobs, fallback, modelManifest: models, workers })
const chunks = plan.match(/[\s\S]{1,60000}/g)
const result = spawnSync('python3', ['-B', fromRoot('scripts/rom/publish_arbol_sprites.py'), source, output, check ? '--comprobar' : '--generar', '--plan-json', ...chunks], {
  stdio: 'inherit',
})
if (result.status !== 0) throw new Error(result.error?.message ?? 'No se pudo publicar/verificar el lote 3D')
const published = JSON.parse(readFileSync(join(output, 'manifest.json'), 'utf8'))
const index = Object.fromEntries(published.sprites.map(s => [s.name, { width: s.width, height: s.height, spriteScale: s.spriteScale, anchor: s.anchor, bounds: s.bounds, ...(s.framing ? { framing: s.framing } : {}) }]))
const indexPath = fromRoot(`src/generated/arbol/${fixed ? 'sprites3dFijos' : 'sprites3d'}.json`)
const indexText = `${JSON.stringify(index, null, 2)}\n`
if (check) {
  if (readFileSync(indexPath, 'utf8') !== indexText) throw new Error('Índice 3D desactualizado')
} else writeFileSync(indexPath, indexText)
const expected = new Set(['manifest.json', ...published.sprites.map(s => `${s.name}.webp`)])
for (const file of readdirSync(output)) if (!expected.has(file)) throw new Error(`Asset ajeno al lote: ${file}; retíralo antes de publicar`)
console.log(`${published.sprites.length} sprites, ${published.sprites.reduce((sum, s) => sum + s.bytes, 0)} bytes; ${fallback.length} fallbacks`)
