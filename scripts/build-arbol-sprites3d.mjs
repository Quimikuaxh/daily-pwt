/** Publicación offline de los renders USUM. Nunca escribe en la caché de origen. */
import { readFileSync, mkdirSync, existsSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fromRoot } from './lib/paths.mjs'
import { readPool } from './lib/model-pool.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback
const source = resolve(option('--origen', fromRoot('scripts/.cache/arbol/sprites3d')))
const models = resolve(option('--modelos', join(dirname(source), 'models/manifest.json')))
const output = fromRoot('public/sprites/arbol3d')
const check = args.includes('--comprobar')
const workers = Number(option('--procesos', '4'))
if (!Number.isInteger(workers) || workers < 1 || workers > 8) throw new Error('--procesos debe estar entre 1 y 8')
const targets = readPool()
const manifest = JSON.parse(readFileSync(models, 'utf8'))
// Defectos visuales acreditados aunque el extractor marque estos modelos como ok.
const rejected = new Set(['vivillon', 'pheromosa', 'torkoal'])
const wanted = new Set([...targets.requirements.map(s => s.id), ...targets.trainers])
const jobs = [], fallback = []
for (const model of manifest.models.filter(m => wanted.has(m.id)).sort((a, b) => a.id.localeCompare(b.id))) {
  if (model.status !== 'ok' || rejected.has(model.id)) {
    fallback.push({ id: model.id, reason: rejected.has(model.id) ? 'Defecto visual pendiente (model-validation.json)' : model.reason, status: model.status })
    continue
  }
  for (const side of model.sides) {
    const name = `${model.id}-${side}`
    if (!existsSync(join(source, `${name}.sprite.json`))) {
      fallback.push({ id: model.id, side, reason: 'Render ausente en la caché', status: 'missing' })
      continue
    }
    jobs.push({ id: model.id, side, name, kind: model.kind, source: model.source })
  }
}
const covered = new Set(manifest.models.map(m => m.id))
for (const id of wanted) if (!covered.has(id)) throw new Error(`Id sin modelo ni exclusión: ${id}`)
mkdirSync(output, { recursive: true })
console.log(`Origen: ${source}; ${jobs.length} sprites seleccionados; ${fallback.length} fallbacks`)
const planPath = fromRoot('scripts/.cache/arbol/publish-sprites3d-plan.json')
mkdirSync(dirname(planPath), { recursive: true })
writeFileSync(planPath, JSON.stringify({ jobs, fallback, modelManifest: models, workers }))
let result
try {
  result = spawnSync('python3', [fromRoot('scripts/rom/publish_arbol_sprites.py'), source, output, planPath, check ? '--comprobar' : '--generar'], {
    stdio: 'inherit',
  })
} finally { rmSync(planPath, { force: true }) }
if (result.status !== 0) throw new Error(result.error?.message ?? 'No se pudo publicar/verificar el lote 3D')
const published = JSON.parse(readFileSync(join(output, 'manifest.json'), 'utf8'))
const index = Object.fromEntries(published.sprites.map(s => [s.name, { width: s.width, height: s.height, spriteScale: s.spriteScale, anchor: s.anchor, bounds: s.bounds, ...(s.framing ? { framing: s.framing } : {}) }]))
const indexPath = fromRoot('src/generated/arbol/sprites3d.json')
const indexText = `${JSON.stringify(index, null, 2)}\n`
if (check) {
  if (readFileSync(indexPath, 'utf8') !== indexText) throw new Error('Índice 3D desactualizado')
} else writeFileSync(indexPath, indexText)
const expected = new Set(['manifest.json', ...published.sprites.map(s => `${s.name}.webp`)])
for (const file of readdirSync(output)) if (!expected.has(file)) throw new Error(`Asset ajeno al lote: ${file}; retíralo antes de publicar`)
console.log(`${published.sprites.length} sprites, ${published.sprites.reduce((sum, s) => sum + s.bytes, 0)} bytes; ${fallback.length} fallbacks`)
