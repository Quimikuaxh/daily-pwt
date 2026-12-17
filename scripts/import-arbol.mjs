/** X1: pools USUM desde capturas fijadas; no necesita conexión. Véase data/arbol/raw/trainers/README.md. */
import { buildArbolSpecials } from './lib/arbol-specials.mjs'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { JSDOM } from 'jsdom'
import { Dex } from '@pkmn/dex'
import { Generations } from '@pkmn/data'
import { isMain } from './lib/cli.mjs'
import { fromRoot } from './lib/paths.mjs'
import { toId } from './lib/dex.mjs'
import { spanishKey, loadNameAliases, typeFromSpanish } from './lib/pwt-normalize.mjs'
import { parseWikidex } from './lib/pwt-parse-wikidex.mjs'

const ZERO_EVS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
/**
 * Especies añadidas sin set en el Árbol ni en Smogon Gen 7 (§3.2): se toma su set del PWT, con naturaleza y EV supuestos porque el PWT no
 * los publica. Pikachu de Rojo: decisión de Jose del 29/11/2026 (descartado: su set de HGSS).
 */
/** Tema de cada rival: su fuente de verdad es `arbolTrainers` de data/audio.json (docs/ARBOL-BATALLA.md §3.8). */
const arbolMusic = Object.fromEntries(Object.entries(JSON.parse(readFileSync(fromRoot('data', 'audio.json'), 'utf8')).arbolTrainers ?? {}).filter(([id]) => !id.startsWith('_')))

const PWT_COMPLETIONS = { 'rojo:pikachu': { variant: 'rojo-champions', nature: 'jolly', evs: { atk: 252, spe: 252 } } }

const gen7 = new Generations(Dex).get(7)
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
const RAW = fromRoot('data', 'arbol', 'raw')
const SOURCES = fromRoot('data', 'arbol', 'raw', 'trainers')
const CACHE = fromRoot('scripts', '.cache', 'arbol')
const clean = (text = '') => text.replace(/[\s\u00a0]+/g, ' ').trim()
const json = (value) => JSON.stringify(value, null, 2) + '\n'
const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
const first = (value) => Array.isArray(value) ? value[0] : value
const evsOf = (evs) => Object.fromEntries(STATS.map((stat) => [stat, evs[stat] ?? 0]))

const ROSTER = [
  ['rojo', 'Rojo', 'Red', 'M'], ['azul', 'Azul', 'Blue', 'M'], ['destra', 'Destra', 'Anabel', 'F'],
  ['acromo', 'Acromo', 'Colress', 'M'], ['cintia', 'Cintia', 'Cynthia', 'F'], ['dexio', 'Dexio', 'Dexio', 'M'],
  ['aza', 'Aza', 'Grimsley', 'M'], ['guzman', 'Guzmán', 'Guzma', 'M'], ['kiawe', 'Kiawe', 'Kiawe', 'M'],
  ['kukui', 'Kukui', 'Kukui', 'M'], ['lulu', 'Lulú', 'Mallow', 'F'], ['francine', 'Francine', 'Plumeria', 'F'],
  ['sina', 'Sina', 'Sina', 'F'], ['blasco', 'Blasco', 'Wally', 'M'],
]

/** Conserva el HTML original, comprimido sin fecha. Solo lee la caché local: nunca descarga implícitamente. */
export function archiveArbolSources({ check = false } = {}) {
  const snapshots = JSON.parse(readFileSync(`${CACHE}/snapshots.json`, 'utf8'))
  const files = Object.keys(snapshots).filter((file) => file.endsWith('.html'))
  // Conserva todos los tiers capturados, también para acreditar ausencias en el orden de fallback.
  const tiers = ['ou', 'uu', 'ru', 'nu', 'pu', 'zu', 'lc', 'ubers']
  files.push(...tiers.map((tier) => `smogon/gen7${tier}.json`))
  const manifest = { formatVersion: 1, files: files.map((file) => {
    const original = readFileSync(`${CACHE}/${file}`)
    const compressed = gzipSync(original, { level: 9, mtime: 0 })
    const metadata = snapshots[file] ?? snapshots['smogon/gen7*.json']
    const name = file.replaceAll('/', '-') + '.gz'
    emit(`${SOURCES}/${name}`, compressed, check)
    const archiveDate = metadata.archive?.match(/\/web\/(\d{4})(\d{2})(\d{2})/)?.slice(1).join('-')
    return { file: name, cacheFile: file, url: metadata.url.replace('gen7<tier>', file.split('/').at(-1)?.replace('.json', '') ?? ''),
      ...(metadata.archive ? { archiveUrl: metadata.archive } : {}), capturedOn: metadata.downloadedOn ?? archiveDate,
      credit: file.startsWith('bulbapedia') ? 'Bulbapedia (CC BY-NC-SA)' : file.startsWith('wikidex') ? 'WikiDex (CC BY-SA)' : 'Smogon / data.pkmn.cc',
      sha256: sha256(original), gzipSha256: sha256(compressed) }
  }) }
  emit(`${SOURCES}/manifest.json`, json(manifest), check)
  return manifest
}

export function readArbolSource(cacheFile, { sourcesDir = SOURCES } = {}) {
  const manifest = JSON.parse(readFileSync(`${sourcesDir}/manifest.json`, 'utf8'))
  const entry = manifest.files.find((file) => file.cacheFile === cacheFile)
  if (!entry) throw new Error(`Fuente no fijada: ${cacheFile}`)
  const bytes = readFileSync(`${sourcesDir}/${entry.file}`)
  if (sha256(bytes) !== entry.gzipSha256) throw new Error(`SHA-256 gzip incorrecto: ${cacheFile}`)
  const original = gunzipSync(bytes)
  if (sha256(original) !== entry.sha256) throw new Error(`SHA-256 original incorrecto: ${cacheFile}`)
  return { text: original.toString('utf8'), entry }
}

/** Formas indicadas por el icono de Bulbapedia (la columna escrita omite la forma). */
function speciesFromRow(cells) {
  const name = clean(cells[2].querySelector('a[title$="(Pokémon)"]')?.textContent)
  let species = gen7.species.get(toId(name))
  if (!species?.exists) throw new Error(`Especie desconocida: ${name}`)
  const icon = cells[1].querySelector('img')?.getAttribute('src')?.split('/').at(-1) ?? ''
  if (/\dAMS6\.png$/.test(icon)) species = gen7.species.get(`${species.id}alola`)
  if (icon === '745MnMS6.png') species = gen7.species.get('lycanrocmidnight')
  if (!species?.exists) throw new Error(`Forma desconocida: ${name} (${icon})`)
  return species.id
}

/** Tablas de 15 columnas: número, icono, especie, objeto, cuatro movimientos, naturaleza y seis EV. */
export function parseArbolBulbapedia(html) {
  const document = new JSDOM(html).window.document
  const tables = []
  let section = ''
  let anchor = ''
  for (const element of document.querySelectorAll('h2, h3, h4, table')) {
    if (element.matches('h2, h3, h4')) {
      section = clean(element.querySelector('.mw-headline')?.textContent ?? element.textContent)
      anchor = element.querySelector('.mw-headline')?.id ?? ''
      continue
    }
    if (!element.querySelector('a[title="Nature"]')) continue
    const sets = []
    const excluded = []
    for (const row of element.querySelectorAll('tr')) {
      const cells = [...row.children]
      if (!/^\d{3,4}$/.test(clean(cells[0]?.textContent))) continue
      if (cells.length !== 15) throw new Error(`Fila inesperada en ${section}: ${cells.length} columnas`)
      const version = clean(cells[2].querySelector('sup')?.textContent)
      if (version === 'SM' || version === 'S M') { excluded.push(clean(cells[2].textContent)); continue }
      const values = cells.slice(9).map((cell) => clean(cell.textContent))
      if (values.some((value) => !/^(?:-|\d+)$/.test(value))) throw new Error(`EV ilegible: ${values}`)
      const set = { species: speciesFromRow(cells), item: toId(clean(cells[3].textContent)),
        moves: cells.slice(4, 8).map((cell) => toId(clean(cell.textContent))), nature: toId(clean(cells[8].textContent)),
        evs: Object.fromEntries(STATS.map((stat, index) => [stat, values[index] === '-' ? 0 : Number(values[index])])) }
      if (set.moves.some((move) => move && !gen7.moves.get(move)?.exists)) throw new Error(`Movimiento ilegible en ${section}: ${set.moves}`)
      sets.push(set)
    }
    if (!sets.length) throw new Error(`Tabla sin sets: ${section}`)
    tables.push({ section, anchor, sets, excluded })
  }
  document.defaultView.close()
  return tables
}

function spanishResolver() {
  const aliases = loadNameAliases()
  const names = ['src/generated/names-es.json', 'src/generated/arbol/names-es.json'].map((path) => JSON.parse(readFileSync(fromRoot(path), 'utf8')))
  const index = Object.fromEntries(['species', 'items', 'moves', 'abilities'].map((category) => {
    const entries = new Map()
    for (const source of names) for (const [id, name] of Object.entries(source[category])) {
      const key = spanishKey(name)
      if (!entries.has(key)) entries.set(key, [])
      if (!entries.get(key).includes(id)) entries.get(key).push(id)
    }
    for (const [key, id] of aliases.es[category]) entries.set(key, [id])
    const treeAliases = JSON.parse(readFileSync(`${SOURCES}/aliases.json`, 'utf8'))
    for (const [name, id] of Object.entries(treeAliases[category] ?? {})) entries.set(spanishKey(name), [id])
    return [category, entries]
  }))
  return (category, name) => index[category].get(spanishKey(name)) ?? []
}

/** Reutiliza el parser de equipos del PWT delimitando solo las secciones de los 14 rivales originales. */
export function parseArbolWikidex(html, { roster = ROSTER } = {}) {
  const document = new JSDOM(html).window.document
  const resolve = spanishResolver()
  const result = roster.map(([id, nameEs]) => {
    const heading = [...document.querySelectorAll('h3')].find((h) => clean(h.querySelector('.mw-headline')?.textContent) === nameEs)
    if (!heading) throw new Error(`Falta ${nameEs} en WikiDex`)
    let section = ''
    for (let next = heading.nextElementSibling; next && !next.matches('h2,h3'); next = next.nextElementSibling) section += next.outerHTML
    const fragment = new JSDOM(section).window.document
    const blocks = [...fragment.querySelectorAll('.e-pokemon')]
    const entries = parseWikidex(`<h2><span class="mw-headline">Participantes</span></h2>${heading.outerHTML}${section}`)
    const sets = entries[0].team.map((set, index) => {
      const types = set.types.map(typeFromSpanish).map((type) => toId(type ?? ''))
      const abilities = set.abilities.flatMap((name) => name.split(/,\s*/)).map((name) => {
        const ids = resolve('abilities', name)
        if (ids.length !== 1) throw new Error(`Habilidad WikiDex sin resolver (${id}): ${name}`)
        return ids[0]
      })
      let species = [...gen7.species].filter((s) => resolve('species', set.species).includes(s.id) && !s.battleOnly && same(s.types.map(toId), types) && abilities.every((a) => Object.values(s.abilities).map(toId).includes(a)))
      if (species.length !== 1) {
        const image = blocks[index].querySelector('.e-d-sprite img')?.getAttribute('alt') ?? ''
        species = species.filter((s) => /Alola/.test(image) ? s.forme === 'Alola' : !s.forme)
      }
      if (species.length !== 1) throw new Error(`Forma WikiDex ambigua (${id}): ${set.species}`)
      const get = (category, name) => {
        const ids = resolve(category, name)
        if (ids.length !== 1) throw new Error(`Nombre WikiDex sin resolver (${id}, ${category}): ${name} (${ids})`)
        return ids[0]
      }
      return { species: species[0].id, item: get('items', set.item), moves: set.moves.map((name) => name === '-' ? '' : get('moves', name)), abilities }
    })
    const classEs = clean(fragment.querySelector('table.tabvideojuegos th')?.textContent)
    fragment.defaultView.close()
    return { id, classEs, sets }
  })
  document.defaultView.close()
  return result
}

function emit(path, content, check) {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content)
  if (check) {
    if (!existsSync(path) || !readFileSync(path).equals(bytes)) throw new Error(`Regeneración distinta: ${path}`)
  } else {
    mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true })
    writeFileSync(path, bytes)
  }
}

function normalAbilities(species) {
  return [...new Set(Object.entries(gen7.species.get(species).abilities).filter(([slot]) => slot !== 'H').map(([, name]) => toId(name)))]
}

export function buildArbolTrainers({ sourceReader = readArbolSource } = {}) {
  const legends = sourceReader('bulbapedia-Battle_Tree.html')
  const specials = sourceReader('bulbapedia-List_of_Battle_Tree_Trainers.html')
  const generic = sourceReader('bulbapedia-List_of_Battle_Tree_Pokemon.html')
  const spanish = sourceReader('wikidex-Arbol_de_Combate.html')
  const legendTables = parseArbolBulbapedia(legends.text)
  const specialTables = parseArbolBulbapedia(specials.text)
  const wikidex = parseArbolWikidex(spanish.text)
  const report = { dataVersion: 'arbol-1', sources: JSON.parse(readFileSync(`${SOURCES}/manifest.json`, 'utf8')), decisions: [
    'Solo USUM cuando la fila distingue SM/USUM; se conservan también las filas comunes.',
    'Azul no tiene pools Single en la captura: normal procede de Double 20 y super de Super Double 50.',
    'Las formas se identifican por icono en Bulbapedia y por tipos y habilidades en WikiDex.',
    'verified contrasta especie, objeto y cuatro movimientos; naturaleza y EV solo están publicados en Bulbapedia.',
    'Se conservan los EV publicados: no se completan artificialmente los sets por debajo de rules.fullEvTotal (252 + 252).',
    'Las capturas genéricas no contienen Pikachu, Roserade ni Azumarill; se consulta Smogon sin inventar sets ausentes.',
    'Los pools incluyen formas distintas por separado; los recuentos del diseño agrupaban las formas bajo su especie base.',
    'WikiDex publica también habilidades ocultas: se conservan cuando aparecen expresamente para esa forma.',
  ], inputHashes: Object.fromEntries(['src/generated/names-es.json', 'src/generated/arbol/names-es.json', 'data/pwt-raw/name-aliases.json', 'data/arbol/raw/trainers/aliases.json', 'src/core/arbol/arbol-rules.json', 'data/trainers.json', 'data/audio.json', ...['sets-v2.txt', 'lylia.txt', 'tree-sets.json', 'tree-sets-raw.json'].map(name => `data/arbol/raw/specials/${name}`)].map((path) => [path, sha256(readFileSync(fromRoot(path)))])), excludedSmRows: [], discrepancies: [], abilityFallbacks: [], comparisons: [], completions: [], missingCompletions: [], evTotals: [], underFullEv: [] }
  const trainers = ROSTER.map(([id, nameEs, nameEn, gender], index) => {
    const category = index < 2 ? 'legend' : 'special'
    const wiki = wikidex.find((entry) => entry.id === id)
    const tables = index < 2
      ? legendTables.filter((table) => id === 'rojo' ? /^(Super )?Single Battle/.test(table.section) : /^(Super )?Double Battle/.test(table.section))
      : specialTables.filter((table) => table.section === nameEn)
    if (tables.length !== (index < 2 ? 2 : 1)) throw new Error(`Número de tablas inesperado: ${id}`)
    const pool = []
    const counts = new Map()
    for (const table of tables) {
      report.excludedSmRows.push(...table.excluded.map((row) => ({ trainer: id, section: table.section, row })))
      for (const original of table.sets) {
        const number = (counts.get(original.species) ?? 0) + 1
        counts.set(original.species, number)
        const candidates = wiki.sets.filter((s) => s.species === original.species)
        const matches = candidates.filter((s) => s.item === original.item && same(s.moves, original.moves))
        const abilities = [...new Set((matches.length ? matches : candidates).flatMap((s) => s.abilities))]
        const set = { id: `${id}-${original.species}-${number}`, ...original, abilities: abilities.length ? abilities : normalAbilities(original.species), level: 50,
          verified: matches.length > 0, source: 'tree', sourceUrl: `${index < 2 ? legends.entry.url : specials.entry.url}#${table.anchor}`,
          ...(index < 2 ? { poolTier: table.section.startsWith('Super') ? 'super' : 'normal' } : {}) }
        if (!abilities.length) report.abilityFallbacks.push({ id: set.id, abilities: set.abilities, reason: 'WikiDex no publica esta forma: habilidades de Gen 7 salvo oculta.' })
        const comparison = { id: set.id, status: set.verified ? 'verified' : candidates.length ? 'discrepancy' : 'single-source',
          primary: { species: set.species, item: set.item, moves: set.moves }, secondaryUrl: `${spanish.entry.url}#${nameEs}`, secondary: candidates }
        report.comparisons.push(comparison)
        if (!set.verified) report.discrepancies.push(comparison)
        pool.push(set)
      }
    }
    return { id, nameEs, nameEn, gender, category, classEs: wiki.classEs, ivs: index < 2 ? 30 : 25, sprite: id, music: arbolMusic[id] ?? null, pool }
  })
  const rules = JSON.parse(readFileSync(fromRoot('src/core/arbol/arbol-rules.json'), 'utf8'))
  trainers.push(...buildArbolSpecials(arbolMusic))
  const pwtTrainers = JSON.parse(readFileSync(fromRoot('data/trainers.json'), 'utf8'))
  const genericTables = parseArbolBulbapedia(generic.text)
  const tiers = ['ou', 'uu', 'ru', 'nu', 'pu', 'zu', 'lc', 'ubers']
  const smogon = tiers.map((tier) => ({ tier, ...sourceReader(`smogon/gen7${tier}.json`) }))
  for (const [trainerId, speciesList] of Object.entries(rules.completions)) for (const species of speciesList) {
    const trainer = trainers.find((t) => t.id === trainerId)
    const donor = trainers.find((t) => t.category === 'special' && t.pool.some((s) => s.species === species && s.source === 'tree'))
    let selected = []
    let origin
    if (donor) {
      origin = `Pool de ${donor.nameEs}; especie añadida aprobada en docs/ARBOL-BATALLA.md §3.2.`
      selected = donor.pool.filter((s) => s.species === species && s.source === 'tree').slice(0, 2)
    } else {
      origin = 'Pool genérico del Árbol; especie añadida aprobada en docs/ARBOL-BATALLA.md §3.2.'
      selected = genericTables.flatMap((table) => table.sets).filter((s) => s.species === species && s.moves.every(Boolean)).slice(0, 2).map((s) => ({ ...s, level: 50, abilities: normalAbilities(species), verified: false, sourceUrl: generic.entry.url, _abilityFallback: true }))
      for (const source of smogon) {
        if (selected.length) break
        const sets = Object.entries(JSON.parse(source.text)).find(([name]) => toId(name) === species)?.[1]
        if (!sets) continue
        origin = `Smogon Gen 7 ${source.tier} (primera alternativa de cada casilla); especie añadida aprobada en docs/ARBOL-BATALLA.md §3.2.`
        selected = Object.entries(sets).filter(([, s]) => s.nature && s.evs && s.moves?.length === 4).slice(0, 2).map(([name, s]) => ({
          species, item: toId(first(s.item)), moves: s.moves.map((m) => toId(first(m))), nature: toId(first(s.nature)), evs: evsOf(s.evs),
          abilities: s.ability ? [toId(first(s.ability))] : normalAbilities(species), level: 50, verified: false, sourceUrl: source.entry.url,
          origin: `${origin} Set: ${name}.`, _abilityFallback: !s.ability,
        }))
      }
    }
    const fromPwt = PWT_COMPLETIONS[`${trainerId}:${species}`]
    if (!selected.length && fromPwt) {
      const variant = pwtTrainers.trainers.find((t) => t.id === trainerId)?.variants.find((v) => v.id === fromPwt.variant)
      const pwtSet = variant?.team.find((s) => s.species === species)
      if (pwtSet) {
        origin = `Su set del PWT (${variant.sourceTournament}, data/trainers.json), elegido por Jose el 29/11/2026: no hay ${species} en el Árbol ni en Smogon Gen 7. Naturaleza y EV supuestos (el PWT no los publica), como los sets ofensivos del Árbol.`
        selected = [{ species, item: pwtSet.item, moves: [...pwtSet.moves], nature: fromPwt.nature, evs: { ...ZERO_EVS, ...fromPwt.evs }, abilities: [...pwtSet.abilities], level: 50, verified: false, sourceUrl: variant.sourceUrl }]
      }
    }
    if (!selected.length) {
      report.missingCompletions.push({ trainer: trainerId, species, reason: 'No hay set en las capturas del Árbol ni en los ocho tiers de Smogon Gen 7; hace falta una fuente adicional.' })
      continue
    }
    selected.forEach((original, index) => {
      const set = { ...original }
      delete set.poolTier
      const abilityFallback = set._abilityFallback
      delete set._abilityFallback
      const completion = { ...set, id: `${trainerId}-${species}-${index + 1}`, source: 'completion', origin: set.origin ?? origin }
      trainer.pool.push(completion)
      report.completions.push({ id: completion.id, origin: completion.origin, sourceUrl: completion.sourceUrl })
      if (abilityFallback) report.abilityFallbacks.push({ id: completion.id, abilities: completion.abilities, reason: 'Fuente sin habilidad: habilidades de Gen 7 salvo oculta.' })
    })
  }
  report.evTotals = trainers.flatMap((t) => t.pool.map((s) => ({ trainer: t.id, id: s.id, total: STATS.reduce((sum, stat) => sum + s.evs[stat], 0) })))
  report.underFullEv = report.evTotals.filter((s) => s.total < rules.fullEvTotal)
  report.summary = { trainers: trainers.length, sets: report.evTotals.length, verified: trainers.flatMap((t) => t.pool).filter((s) => s.verified).length,
    discrepancies: report.discrepancies.length, underFullEv: report.underFullEv.length, missingCompletions: report.missingCompletions.length,
    speciesByTrainer: Object.fromEntries(trainers.map((t) => [t.id, [...new Set(t.pool.map((s) => s.species))]])) }
  return { trainersFile: { dataVersion: 'arbol-1', trainers, rosterSchedule: [{ fromDayIndex: 0, trainerIds: rules.legacyTrainerIds }, { fromDayIndex: rules.rosterExpansionDay, trainerIds: rules.trainerIds }] }, report }
}

export function generateArbol({ check = false } = {}) {
  const result = buildArbolTrainers()
  emit(fromRoot('data/arbol/trainers.json'), json(result.trainersFile), check)
  emit(`${RAW}/report.json`, json(result.report), check)
  return result
}

if (isMain(import.meta.url)) {
  try {
    const flags = new Set(process.argv.slice(2))
    for (const flag of flags) if (!['--offline', '--check', '--raw'].includes(flag)) throw new Error(`Opción desconocida: ${flag}`)
    if (flags.has('--raw')) archiveArbolSources({ check: flags.has('--check') })
    else {
      const { report } = generateArbol({ check: flags.has('--check') })
      console.log(json(report.summary))
      if (report.missingCompletions.length) { console.error('Entrega incompleta: consulta missingCompletions en data/arbol/raw/report.json.'); process.exitCode = 1 }
    }
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
