/** X3: datos Gen 7 separados; regeneración offline desde CSV de PokeAPI versionados y verificados. */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Dex } from '@pkmn/dex'
import { Generations } from '@pkmn/data'
import { buildNamesEs, parseCsv, POKEAPI_COMMIT } from './build-names-es.mjs'
import { buildDescriptionsEs } from './build-descriptions-es.mjs'
import { buildDex } from './build-dex.mjs'
import { fromRoot } from './lib/paths.mjs'
import { isMain } from './lib/cli.mjs'
import { toId } from './lib/dex.mjs'

export const gen7 = new Generations(Dex).get(7)
const RAW = fromRoot('data', 'arbol', 'raw', 'pokeapi')
const OUTPUT = fromRoot('src', 'generated', 'arbol')
const NAME_OVERRIDES = fromRoot('data', 'arbol', 'names-es-overrides.json')
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const json = (value) => JSON.stringify(value) + '\n'
const readManifest = () => JSON.parse(readFileSync(`${RAW}/manifest.json`, 'utf8'))

/** Comprueba ambos hashes antes de parsear; una caché local no puede cambiar la entrega versionada. */
export function readArbolCsv(name) {
  const manifest = readManifest()
  if (manifest.commit !== POKEAPI_COMMIT) throw new Error('El commit de PokeAPI no coincide con el generador de nombres.')
  const entry = manifest.files.find((file) => file.file === `${name}.csv.gz`)
  if (!entry) throw new Error(`CSV no incluido en el manifiesto: ${name}`)
  const packed = readFileSync(`${RAW}/${entry.file}`)
  if (sha256(packed) !== entry.gzipSha256) throw new Error(`SHA-256 comprimido incorrecto: ${name}`)
  const raw = gunzipSync(packed)
  if (sha256(raw) !== entry.sha256) throw new Error(`SHA-256 incorrecto: ${name}`)
  return normalizeArbolIdentifiers(name, parseCsv(raw.toString('utf8')))
}

/** PokeAPI separa Z físicos/especiales y cristales equipados/en bolsa; @pkmn usa un solo identificador. */
export function normalizeArbolIdentifiers(name, rows) {
  if (name !== 'moves' && name !== 'items') return rows
  return rows.map((row) => ({
    ...row,
    identifier: row.identifier
      .replace(/--physical$/, '')
      .replace(/--held$/, '')
      .replace(/^pretty-wing$/, 'pretty-feather'),
  }))
}

export function missingArbolTexts(names, descriptions) {
  const missing = []
  for (const category of ['species', 'moves', 'abilities', 'items', 'types']) {
    for (const entry of gen7[category]) {
      const id = category === 'moves' ? toId(entry.name) : category === 'types' ? entry.name : entry.id
      if (!names[category]?.[id]) missing.push(`nombre ${category}.${id}`)
      if (category !== 'species' && category !== 'types' && !descriptions[category]?.[id]) missing.push(`descripción ${category}.${id}`)
    }
  }
  return missing
}

export async function buildArbolNames({ csvReader = readArbolCsv } = {}) {
  const overrides = JSON.parse(readFileSync(NAME_OVERRIDES, 'utf8'))
  const names = await buildNamesEs({ offline: true, generation: gen7, csvReader, overrides })
  // USUM (18) primero; SM (17) solo para entradas sin texto en USUM. Nunca textos de generaciones posteriores.
  const descriptions = await buildDescriptionsEs({
    offline: true, generation: gen7, csvReader, versionGroups: ['18', '17'], itemVersionGroups: ['18', '17'],
  })
  const missing = missingArbolTexts(names, descriptions)
  if (missing.length) throw new Error(`Textos Gen 7 incompletos:\n${missing.join('\n')}`)
  return { 'names-es.json': names, 'descriptions-es.json': descriptions, 'dex-gen7.json': buildDex(gen7) }
}

export async function generateArbolNames({ check = false } = {}) {
  const output = await buildArbolNames()
  const manifest = {
    dataVersion: 'arbol-texts-2', sourceManifest: 'data/arbol/raw/pokeapi/manifest.json',
    sourceManifestSha256: sha256(readFileSync(`${RAW}/manifest.json`)),
    nameOverrides: { file: 'data/arbol/names-es-overrides.json', sha256: sha256(readFileSync(NAME_OVERRIDES)) },
    versionGroups: ['ultra-sun-ultra-moon', 'sun-moon'],
    files: Object.entries(output).map(([file, value]) => ({ file, sha256: sha256(json(value)) })),
  }
  output['manifest.json'] = manifest
  if (!check) mkdirSync(OUTPUT, { recursive: true })
  for (const [file, value] of Object.entries(output)) {
    const bytes = json(value)
    if (check) {
      if (readFileSync(`${OUTPUT}/${file}`, 'utf8') !== bytes) throw new Error(`Regeneración distinta: src/generated/arbol/${file}`)
    } else writeFileSync(`${OUTPUT}/${file}`, bytes)
  }
  return output
}

if (isMain(import.meta.url)) {
  const flags = process.argv.slice(2)
  if (flags.some((flag) => !['--check', '--offline'].includes(flag))) throw new Error('Uso: npm run gen:arbol-names -- [--offline] [--check]')
  const output = await generateArbolNames({ check: flags.includes('--check') })
  console.log(`Árbol Gen 7: ${Object.entries(output['names-es.json']).map(([category, entries]) => `${Object.keys(entries).length} ${category}`).join(', ')}; textos completos y fuentes verificadas.`)
}
