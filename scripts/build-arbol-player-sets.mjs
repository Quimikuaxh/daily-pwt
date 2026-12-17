/** X2: pool del jugador Gen 7 desde fuentes fijadas de X1; nunca usa caché ni red. */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { TeamValidator } from '@pkmn/sim'
import { isMain } from './lib/cli.mjs'
import { fromRoot } from './lib/paths.mjs'
import { toId } from './lib/dex.mjs'
import { NO_SYNERGY_TAG, solarBeamProblems, synergyProblems } from './lib/set-synergy.mjs'
import { optionsOf, resolveSmogonSet } from './build-player-sets.mjs'
import { parseArbolBulbapedia, readArbolSource } from './import-arbol.mjs'
import { arbolSetProblems, gen7 } from './validate-arbol.mjs'

export const ARBOL_SMOGON_TIERS = ['ubers', 'ou', 'uu', 'ru', 'nu', 'pu', 'zu']
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
const json = (value) => JSON.stringify(value, null, 2) + '\n'
const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const readJson = (path) => JSON.parse(readFileSync(fromRoot(path), 'utf8'))
const normalAbilities = (species) => [...new Set(Object.entries(gen7.species.get(species).abilities).filter(([slot]) => slot !== 'H').map(([, name]) => toId(name)))]
const evTotal = (set) => STATS.reduce((sum, stat) => sum + set.evs[stat], 0)
export const arbolPlayerSetKey = (set) => JSON.stringify([set.species, set.item, [...set.abilities].sort(), [...set.moves].sort(), set.nature, STATS.map((stat) => set.evs[stat])])

/** Una sola variante por set Smogon, igual que el PWT; naturaleza y EV publicados, sin rellenar el total. */
export function resolveArbolSmogonSet(speciesName, setName, raw) {
  const candidate = resolveSmogonSet(speciesName, setName, raw, gen7)
  if (candidate.problem) return candidate
  const evs = optionsOf(raw.evs)[0]
  if (!raw.nature || !evs) return { problem: 'fuente sin naturaleza o EV publicados' }
  return { species: candidate.species, item: candidate.item, moves: candidate.moves, abilities: candidate.abilities,
    nature: toId(optionsOf(raw.nature)[0]), evs: Object.fromEntries(STATS.map((stat) => [stat, evs[stat] ?? 0])),
    level: 50, verified: false, source: 'smogon' }
}

/** Los tags conservan todos los orígenes tras deduplicar; el primer origen conserva el id y la URL. */
export async function buildArbolPlayerPool({ trainersFile, smogonByTier, genericSets, rules, abilityFallbacks = [] }) {
  const pool = new Map()
  const counters = new Map()
  const reservedIds = new Set(trainersFile.trainers.flatMap((trainer) => trainer.pool.map((set) => set.id)))
  const validator = new TeamValidator('gen7customgame')
  const report = { dataVersion: 'arbol-1', discarded: [], duplicates: [], abilityFallbacks: [], noSynergy: [], evTotals: [], underFullEv: [] }
  const add = async (original, origin, label, fallback = false) => {
    // Cuenta también los descartados y duplicados: filtrar no renumera las otras filas del origen y especie.
    const countKey = `${origin}-${original.species ?? 'unknown'}`
    const number = (counters.get(countKey) ?? 0) + 1
    counters.set(countKey, number)
    const id = `${countKey}-${number}`
    if (reservedIds.has(id)) throw new Error(`Id de jugador colisiona con rivales: ${id}`)
    const discard = (reason) => report.discarded.push({ origin, set: label, reason })
    if (original.problem) { discard(original.problem); return }
    const set = { id, species: original.species, level: 50, item: original.item,
      abilities: [...(original.abilities ?? normalAbilities(original.species))], moves: [...original.moves],
      nature: original.nature, evs: { ...original.evs }, verified: original.verified ?? false,
      source: original.source, sourceUrl: original.sourceUrl, tags: [`source:${origin}`] }
    if (original.source === 'completion') { discard('source completion: añadido exclusivo del rival'); return }
    const problems = await arbolSetProblems(set, id, { rules, player: true })
    if (!problems.length) for (const ability of set.abilities) {
      const legality = validator.validateTeam([{ species: set.species, item: set.item, ability, moves: set.moves,
        nature: set.nature, evs: set.evs, level: 50 }])
      if (legality) problems.push(...legality)
    }
    if (problems.length) { discard(problems.join('; ')); return }
    const key = arbolPlayerSetKey(set)
    if (!pool.has(key)) pool.set(key, set)
    else report.duplicates.push({ origin, set: label, retainedId: pool.get(key).id })
    const retained = pool.get(key)
    if (!retained.tags.includes(`source:${origin}`)) retained.tags.push(`source:${origin}`)
    if (fallback) report.abilityFallbacks.push({ id: retained.id, origin, set: label, abilities: set.abilities,
      reason: 'Fuente sin habilidad: todas las habilidades de la especie en Gen 7 salvo la oculta.' })
  }

  for (const tier of ARBOL_SMOGON_TIERS) {
    const source = smogonByTier[tier]
    if (!source) continue
    for (const [speciesName, namedSets] of Object.entries(source.sets)) for (const [setName, raw] of Object.entries(namedSets)) {
      await add({ ...resolveArbolSmogonSet(speciesName, setName, raw), sourceUrl: source.url }, `smogon-${tier}`, `${speciesName} «${setName}»`, raw.ability === undefined)
    }
  }
  for (const [index, original] of genericSets.entries()) {
    await add({ ...original, source: 'tree' }, 'tree-generic', `fila ${index + 1}: ${original.species}`, !original.abilities)
  }
  const assumedIds = new Set(abilityFallbacks.map((entry) => entry.id))
  // Congela los orígenes históricos: añadir rivales no debe cambiar los equipos del jugador ya publicados (DEC-131).
  const playerTrainers = trainersFile.trainers.filter(trainer => (rules.legacyTrainerIds ?? rules.trainerIds).includes(trainer.id))
  for (const trainer of playerTrainers) for (const original of trainer.pool) {
    await add(original, `tree-${trainer.id}`, original.id, assumedIds.has(original.id) || !original.abilities)
  }
  const sets = [...pool.values()]
  for (const set of sets) {
    const problems = set.tags.some((tag) => tag.startsWith('source:smogon-')) ? solarBeamProblems(set, gen7) : synergyProblems(set, gen7)
    if (problems.length) {
      set.tags.push(NO_SYNERGY_TAG)
      report.noSynergy.push({ id: set.id, problems })
    }
    report.evTotals.push({ id: set.id, total: evTotal(set) })
  }
  report.underFullEv = report.evTotals.filter((set) => set.total < rules.fullEvTotal)
  const count = (subset) => ({ sets: subset.length, species: new Set(subset.map((set) => set.species)).size,
    baseSpecies: new Set(subset.map((set) => toId(gen7.species.get(set.species).baseSpecies))).size })
  const origins = [...new Set(sets.flatMap((set) => set.tags.filter((tag) => tag.startsWith('source:')).map((tag) => tag.slice(7))))]
  report.summary = { ...count(sets), bySource: Object.fromEntries(['smogon', 'tree'].map((source) => [source, count(sets.filter((set) => set.source === source))])),
    byOrigin: Object.fromEntries(origins.map((origin) => [origin, count(sets.filter((set) => set.tags.includes(`source:${origin}`)))])),
    discarded: report.discarded.length, duplicates: report.duplicates.length, noSynergy: report.noSynergy.length,
    abilityFallbacks: report.abilityFallbacks.length, underFullEv: report.underFullEv.length }
  report.species = [...new Set(sets.map((set) => set.species))].sort()
  return { playerSetsFile: { dataVersion: 'arbol-1', sets }, report }
}

export async function buildArbolPlayerSets({ sourceReader = readArbolSource } = {}) {
  const sources = []
  const read = (file) => { const source = sourceReader(file); sources.push(source.entry); return source }
  const smogonByTier = Object.fromEntries(ARBOL_SMOGON_TIERS.map((tier) => {
    const source = read(`smogon/gen7${tier}.json`)
    return [tier, { sets: JSON.parse(source.text), url: source.entry.url }]
  }))
  const generic = read('bulbapedia-List_of_Battle_Tree_Pokemon.html')
  const tables = parseArbolBulbapedia(generic.text)
  const genericSets = tables.flatMap((table) => table.sets.map((set) => ({ ...set, sourceUrl: `${generic.entry.url}${table.anchor ? `#${table.anchor}` : ''}` })))
  const trainersFile = readJson('data/arbol/trainers.json')
  const x1Report = readJson('data/arbol/raw/report.json')
  const result = await buildArbolPlayerPool({ trainersFile, smogonByTier, genericSets,
    rules: readJson('src/core/arbol/arbol-rules.json'), abilityFallbacks: x1Report.abilityFallbacks })
  result.report.sources = sources
  result.report.inputHashes = Object.fromEntries(['data/arbol/trainers.json', 'data/arbol/raw/report.json', 'src/core/arbol/arbol-rules.json'].map((path) => [path, sha256(readFileSync(fromRoot(path)))]))
  result.report.excludedSmRows = tables.flatMap((table) => table.excluded)
  result.report.decisions = [
    'Los especiales añadidos el 02/12/2026 son exclusivos del rival; conserva los orígenes de legacyTrainerIds para no cambiar retos publicados (DEC-131).',
    'Solo individuales Gen 7 (Ubers, OU, UU, RU, NU, PU, ZU); LC queda excluido.',
    'Primera opción de objeto, habilidad, naturaleza y EV; primer movimiento válido no repetido de cada casilla, igual que el PWT.',
    'Solo formas finales, sin especies prohibidas ni megas como especie; sin añadidos completion.',
    'Conserva los EV publicados sin completarlos; informa de cada total y de los inferiores a 504.',
    'verified solo acredita contraste de fuentes de X1; Smogon y genéricos tienen fuente única.',
    'Deduplica por especie, objeto, habilidades y movimientos sin orden, naturaleza y seis EV; conserva todos los tags de origen.',
    'Ids por origen, especie y posición en la fuente, contando descartados y duplicados. Los orígenes tree- evitan colisiones con los rivales.',
    'Cuenta especies por forma y también por especie base; los recuentos por tag de origen se solapan si hay duplicados.',
    'Sinergia compartida con el PWT, evaluada en Gen 7; Smogon solo se marca si depende de Rayo Solar.',
  ]
  return result
}

export async function generateArbolPlayerSets({ check = false } = {}) {
  const result = await buildArbolPlayerSets()
  for (const [path, value] of [['data/arbol/player-sets.json', result.playerSetsFile], ['data/arbol/raw/player-sets-report.json', result.report]]) {
    const content = json(value)
    if (check) {
      if (readFileSync(fromRoot(path), 'utf8') !== content) throw new Error(`Salida distinta: ${path}`)
    } else writeFileSync(fromRoot(path), content)
  }
  return result
}

if (isMain(import.meta.url)) {
  try {
    const flags = new Set(process.argv.slice(2))
    for (const flag of flags) if (!['--offline', '--check'].includes(flag)) throw new Error(`Opción desconocida: ${flag}`)
    const { report } = await generateArbolPlayerSets({ check: flags.has('--check') })
    console.log(`Jugador Árbol: ${report.summary.sets} sets, ${report.summary.species} especies/formas; sin sinergia: ${report.summary.noSynergy}; EV < 504: ${report.summary.underFullEv}.`)
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
