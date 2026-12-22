/**
 * Validación de los datos del Daily Battle Tree (docs/ARBOL-BATALLA.md, §3.3). La llama `validate-data.mjs`; también se puede lanzar
 * sola con `node scripts/validate-arbol.mjs`. Solo lee ficheros versionados y @pkmn/data (Gen 7).
 *
 * Mientras no existan `data/arbol/trainers.json` y `data/arbol/player-sets.json` (entregas X1 y X2), no hay nada que validar y se
 * informa de ello sin fallar. En cuanto existe uno, se valida entero.
 */
import { arbolRosterSchedule } from './lib/arbol-schedule.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { Dex } from '@pkmn/dex'
import { Generations } from '@pkmn/data'
import { isMain } from './lib/cli.mjs'
import { toId } from './lib/dex.mjs'
import { fromRoot } from './lib/paths.mjs'
import { arbolAssetTargets, ARBOL_GENERATED } from './lib/arbol-assets.mjs'
import { resolve } from 'node:path'

export const gen7 = new Generations(Dex).get(7)

export const ARBOL_TRAINERS = fromRoot('data', 'arbol', 'trainers.json')
export const ARBOL_PLAYER_SETS = fromRoot('data', 'arbol', 'player-sets.json')
export const ARBOL_NAMES = fromRoot('src', 'generated', 'arbol', 'names-es.json')
export const ARBOL_RULES = fromRoot('src', 'core', 'arbol', 'arbol-rules.json')

const SAFE_ID = /^[a-z0-9-]+$/
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
const SOURCES = ['tree', 'completion', 'smogon', 'propuesta']

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

/** Especie base canónica (la de las formas: `lycanrocdusk` → `lycanroc`). */
const baseSpeciesId = (species) => toId(species.baseSpecies ?? species.name)

export const isForbiddenArbolSpecies = (rules, species) => rules.forbiddenSpecies.includes(baseSpeciesId(species))

/** Problemas de un set frente a @pkmn/data Gen 7, las reglas del Árbol y, si se pasan, los nombres en español. */
export async function arbolSetProblems(set, where, { rules, names = null, player = false, trainerId = null }) {
  const problems = []
  if (!SAFE_ID.test(set.id ?? '')) problems.push(`${where}: id de set no válido «${set.id}»`)
  const species = gen7.species.get(set.species)
  if (!species?.exists || species.gen > 7) return [...problems, `${where}: especie inexistente en Gen 7 «${set.species}»`]
  if (species.id !== set.species) problems.push(`${where}: el id de especie «${set.species}» no es canónico (${species.id})`)
  if (species.isMega || species.forme?.startsWith('Mega')) problems.push(`${where}: «${species.id}» es una megaevolución; el set lleva la especie base y la megapiedra`)
  if (isForbiddenArbolSpecies(rules, species) && (player || !(rules.allowedForbidden?.[trainerId] ?? []).includes(species.id))) problems.push(`${where}: especie especial prohibida en el Árbol «${species.id}»`)
  if (player && species.nfe) problems.push(`${where}: no está totalmente evolucionado`)
  if (set.level !== 50) problems.push(`${where}: nivel ${set.level} (debe ser 50)`)
  if (!SOURCES.includes(set.source)) problems.push(`${where}: source no válido «${set.source}»`)
  if (!/^https:\/\//.test(set.sourceUrl ?? '')) problems.push(`${where}: sourceUrl no es https`)
  if (set.source === 'propuesta' && (set.verified !== false || !set.origin || player)) problems.push(`${where}: propuesta requiere verified:false y origin, solo en rivales`)
  if (set.source === 'completion' && !set.origin) problems.push(`${where}: set añadido (completion) sin origin`)

  const item = gen7.items.get(set.item)
  if (!item?.exists) problems.push(`${where}: objeto inexistente en Gen 7 «${set.item}»`)
  else {
    if (item.id !== set.item) problems.push(`${where}: el id de objeto «${set.item}» no es canónico (${item.id})`)
    if (item.megaStone && !item.megaStone[species.name]) problems.push(`${where}: la megapiedra «${item.id}» no es de ${species.name}`)
    if (item.zMove && item.itemUser && !item.itemUser.includes(species.name)) problems.push(`${where}: el cristal Z «${item.id}» no es de ${species.name}`)
  }

  if (!Array.isArray(set.abilities) || set.abilities.length < 1 || set.abilities.length > 3) problems.push(`${where}: ${set.abilities?.length ?? 0} habilidades (se esperan de 1 a 3)`)
  const speciesAbilityIds = Object.values(species.abilities).map(toId)
  for (const abilityId of set.abilities ?? []) if (!speciesAbilityIds.includes(abilityId)) problems.push(`${where}: la habilidad «${abilityId}» no es de ${species.id}`)

  if (set.moves?.length !== 4) problems.push(`${where}: ${set.moves?.length ?? 0} movimientos (se esperan 4)`)
  if (new Set(set.moves).size !== set.moves?.length) problems.push(`${where}: movimientos repetidos`)
  const copiesMoves = species.id === 'smeargle'
  for (const moveId of set.moves ?? []) {
    const move = gen7.moves.get(moveId)
    if (!move?.exists || move.gen > 7) {
      problems.push(`${where}: movimiento inexistente en Gen 7 «${moveId}»`)
      continue
    }
    // Gen 7 da a cada Poder Oculto con tipo el id común `hiddenpower`; el set conserva el tipo en el suyo (`hiddenpowerfire`).
    const typedHiddenPower = move.id === 'hiddenpower' && /^hiddenpower[a-z]+$/.test(moveId)
    if (move.id !== moveId && !typedHiddenPower) problems.push(`${where}: el id de movimiento «${moveId}» no es canónico (${move.id})`)
    const learnsetId = moveId.startsWith('hiddenpower') ? 'hiddenpower' : moveId
    if (!copiesMoves && !(await gen7.learnsets.canLearn(species.id, learnsetId))) problems.push(`${where}: ${species.id} no aprende «${moveId}» en Gen 7`)
  }

  if (!gen7.natures.get(set.nature ?? '')?.exists) problems.push(`${where}: naturaleza no válida «${set.nature}»`)
  else if (gen7.natures.get(set.nature).id !== set.nature) problems.push(`${where}: el id de naturaleza «${set.nature}» no es canónico`)
  const evs = set.evs ?? {}
  if (STATS.some((stat) => !Number.isInteger(evs[stat]) || evs[stat] < 0 || evs[stat] > rules.maxEvStat)) problems.push(`${where}: EV fuera de rango (0 a ${rules.maxEvStat} en las seis estadísticas)`)
  else if (STATS.reduce((sum, stat) => sum + evs[stat], 0) > rules.maxEvTotal) problems.push(`${where}: más de ${rules.maxEvTotal} EV`)

  if (names) {
    if (!names.species?.[species.id]) problems.push(`${where}: falta el nombre en español de la especie «${species.id}»`)
    if (!names.items?.[set.item]) problems.push(`${where}: falta el nombre en español del objeto «${set.item}»`)
    for (const abilityId of set.abilities ?? []) if (!names.abilities?.[abilityId]) problems.push(`${where}: falta el nombre en español de la habilidad «${abilityId}»`)
    for (const moveId of set.moves ?? []) if (!names.moves?.[moveId]) problems.push(`${where}: falta el nombre en español del movimiento «${moveId}»`)
    if (item?.zMove && typeof item.zMove === 'string' && !names.moves?.[toId(item.zMove)]) problems.push(`${where}: falta el nombre en español del movimiento Z «${toId(item.zMove)}»`)
  }
  return problems
}

const evTotal = (set) => STATS.reduce((sum, stat) => sum + (set.evs?.[stat] ?? 0), 0)
/** Especies distintas para la cláusula de especie: las formas (Muk y Muk de Alola) cuentan como una. */
const distinctSpecies = (pool) => new Set(pool.map((set) => { const species = gen7.species.get(set.species); return species?.exists ? baseSpeciesId(species) : set.species }))

/** Problemas de estructura de un rival (sin la legalidad de sus sets). */
export function arbolTrainerProblems(trainer, rules) {
  const problems = []
  const where = trainer.id
  if (!rules.trainerIds.includes(trainer.id)) problems.push(`${where}: no es uno de los rivales del Árbol`)
  if (!trainer.nameEs || !trainer.nameEn) problems.push(`${where}: sin nameEs o nameEn`)
  if (!trainer.classEs) problems.push(`${where}: sin classEs`)
  if (!['M', 'F'].includes(trainer.gender)) problems.push(`${where}: gender debe ser M o F`)
  if (!['legend', 'special'].includes(trainer.category)) problems.push(`${where}: categoría no válida «${trainer.category}»`)
  else if (trainer.ivs !== rules.ivsByCategory[trainer.category]) problems.push(`${where}: ivs ${trainer.ivs} (se esperan ${rules.ivsByCategory[trainer.category]})`)
  if (!SAFE_ID.test(trainer.sprite ?? '')) problems.push(`${where}: sprite no válido`)
  if (trainer.music !== null && !SAFE_ID.test(trainer.music ?? '')) problems.push(`${where}: music debe ser un id o null`)
  const pool = trainer.pool ?? []
  if (distinctSpecies(pool).size < rules.teamSize) problems.push(`${where}: ${distinctSpecies(pool).size} especies en su pool (mínimo ${rules.teamSize}, con las añadidas de §3.2)`)
  const expectedCompletions = [...(rules.completions[trainer.id] ?? [])].sort()
  const completions = [...new Set(pool.filter((set) => set.source === 'completion').map((set) => set.species))].sort()
  if (JSON.stringify(completions) !== JSON.stringify(expectedCompletions)) problems.push(`${where}: especies añadidas ${JSON.stringify(completions)} (se esperan ${JSON.stringify(expectedCompletions)}, §3.2)`)
  for (const set of pool) {
    if (set.source === 'smogon' && !completions.includes(set.species)) problems.push(`${set.id}: set de Smogon en un pool rival fuera de las especies añadidas`)
    if (set.poolTier && trainer.category !== 'legend') problems.push(`${set.id}: poolTier solo vale en las Leyendas`)
    if (trainer.category === 'legend' && set.source === 'tree' && !set.poolTier) problems.push(`${set.id}: set de Leyenda sin poolTier`)
    if (!set.id?.startsWith(`${trainer.id}-`)) problems.push(`${set.id}: el id debe empezar por «${trainer.id}-»`)
  }
  return problems
}

export function arbolScheduleProblems(schedule, rules) {
  return JSON.stringify(schedule) === JSON.stringify(arbolRosterSchedule(rules)) ? [] : ['rosterSchedule: los 14 originales desde el día 0 y la bolsa ampliada, sin los retirados, desde rosterExpansionDay (DEC-131, DEC-135)']
}

/** Valida los dos ficheros. `trainersFile` o `playerSetsFile` pueden faltar (`null`) mientras no existan. */
export async function validateArbol({ trainersFile, playerSetsFile, names = null, rules }) {
  const problems = []
  const lowEvRivalSets = []
  const ids = new Set()
  const checkId = (set) => {
    if (ids.has(set.id)) problems.push(`id de set duplicado «${set.id}»`)
    ids.add(set.id)
  }

  if (trainersFile) {
    if (!trainersFile.dataVersion) problems.push('trainers.json: sin dataVersion')
    const trainers = trainersFile.trainers ?? []
    const seen = trainers.map((trainer) => trainer.id)
    for (const id of rules.trainerIds) if (!seen.includes(id)) problems.push(`trainers.json: falta el rival «${id}»`)
    if (new Set(seen).size !== seen.length) problems.push('trainers.json: rivales repetidos')
    problems.push(...arbolScheduleProblems(trainersFile.rosterSchedule, rules))
    for (const trainer of trainers) {
      problems.push(...arbolTrainerProblems(trainer, rules))
      for (const set of trainer.pool ?? []) {
        checkId(set)
        problems.push(...(await arbolSetProblems(set, set.id ?? trainer.id, { rules, names, trainerId: trainer.id })))
        // Los equipos traídos del PWT (Máximo, DEC-137) van sin EV a propósito.
        if (evTotal(set) < rules.fullEvTotal && !set.origin?.startsWith('Set del PWT')) lowEvRivalSets.push(`${set.id} (${evTotal(set)})`)
      }
    }
  }

  if (playerSetsFile) {
    if (!playerSetsFile.dataVersion) problems.push('player-sets.json: sin dataVersion')
    if (!playerSetsFile.sets?.length) problems.push('player-sets.json: pool del jugador vacío')
    const keys = new Set()
    for (const set of playerSetsFile.sets ?? []) {
      checkId(set)
      problems.push(...(await arbolSetProblems(set, set.id ?? set.species, { rules, names, player: true })))
      if (set.source === 'completion') problems.push(`${set.id}: source «completion» solo vale en los pools rivales`)
      const key = JSON.stringify([set.species, set.item, [...(set.abilities ?? [])].sort(), [...(set.moves ?? [])].sort(), set.nature, set.evs])
      if (keys.has(key)) problems.push(`${set.id}: set duplicado`)
      keys.add(key)
    }
  }

  return { problems, lowEvRivalSets }
}

/** Al iniciar X4 (manifest o índices presentes), exige la cobertura entera, incluidas las megas. */
export function arbolAssetProblems({ trainersFile, playerSetsFile, boxes, icons, hasFile }) {
  const { spriteIds, backSpriteIds, trainers } = arbolAssetTargets(trainersFile, playerSetsFile)
  const withBack = new Set(backSpriteIds)
  const problems = []
  for (const id of spriteIds) {
    for (const side of withBack.has(id) ? ['front', 'back'] : ['front']) {
      const path = `sprites/gen7/${side}/${id}.gif`
      if (!hasFile(path)) problems.push(`Árbol: falta ${path}`)
      const box = boxes?.[side]?.[id]
      if (!Array.isArray(box) || box.length !== 6 || !box.every(Number.isFinite) || box[0] < 0 || box[1] < 0 || box[2] <= 0 || box[3] <= 0 || box[0] + box[2] > box[4] || box[1] + box[3] > box[5]) problems.push(`Árbol: falta caja válida ${side}/${id}`)
    }
    if (!Number.isInteger(icons?.[id]) || icons[id] < 0) problems.push(`Árbol: falta icono ${id}`)
  }
  if (!hasFile('ui/usum/pokemonicons-sheet.png')) problems.push('Árbol: falta hoja de iconos USUM')
  for (const trainer of trainers) {
    const path = `sprites/trainers/arbol/${trainer.sprite}.png`
    if (!hasFile(path)) problems.push(`Árbol: falta sprite del rival ${trainer.id}: ${path}`)
  }
  return problems
}

/** Sin salidas X4 aún no se exige cobertura; una entrega parcial sí se valida entera. */
export function arbolAssetFileProblems({ trainersFile, playerSetsFile, generatedDirectory = ARBOL_GENERATED, publicDirectory = fromRoot('public') }) {
  const paths = ['sprites-manifest.json', 'sprite-boxes.json', 'icon-index.json'].map((name) => resolve(generatedDirectory, name))
  if (!paths.some(existsSync)) return []
  return arbolAssetProblems({ trainersFile, playerSetsFile,
    boxes: existsSync(paths[1]) ? readJson(paths[1]) : null,
    icons: existsSync(paths[2]) ? readJson(paths[2]) : null,
    hasFile: (path) => existsSync(resolve(publicDirectory, path)),
  })
}

/**
 * Música (§3.8): con el índice de audio del Árbol generado, cada rival tiene tema, está en el índice con su fichero y su pista coincide con
 * la del mapa `trainers` del índice (que sale de `arbolTrainers` de data/audio.json).
 */
export function arbolMusicProblems(trainersFile, audioIndex, hasFile) {
  if (!trainersFile || !audioIndex) return []
  const problems = []
  for (const trainer of trainersFile.trainers ?? []) {
    const entry = trainer.music ? audioIndex.music?.[trainer.music] : null
    if (!trainer.music) problems.push(`Árbol: ${trainer.id} sin tema de combate`)
    else if (!entry) problems.push(`Árbol: el tema «${trainer.music}» de ${trainer.id} no está en el índice de audio`)
    else if (!hasFile(entry.path)) problems.push(`Árbol: falta ${entry.path}`)
    if (trainer.music && audioIndex.trainers?.[trainer.id] !== trainer.music) problems.push(`Árbol: el tema de ${trainer.id} no coincide con el del índice de audio`)
  }
  return problems
}

/** Lee los ficheros que existan y los valida. `skipped` es true si aún no hay ninguno. */
export async function validateArbolFiles() {
  const rules = readJson(ARBOL_RULES)
  const trainersFile = existsSync(ARBOL_TRAINERS) ? readJson(ARBOL_TRAINERS) : null
  const playerSetsFile = existsSync(ARBOL_PLAYER_SETS) ? readJson(ARBOL_PLAYER_SETS) : null
  if (!trainersFile && !playerSetsFile) return { problems: [], lowEvRivalSets: [], skipped: true }
  const names = existsSync(ARBOL_NAMES) ? readJson(ARBOL_NAMES) : null
  const result = await validateArbol({ trainersFile, playerSetsFile, names, rules })
  result.problems.push(...arbolAssetFileProblems({ trainersFile, playerSetsFile }))
  const audioIndexPath = resolve(ARBOL_GENERATED, 'audio-index.json')
  result.problems.push(...arbolMusicProblems(trainersFile, existsSync(audioIndexPath) ? readJson(audioIndexPath) : null, (path) => existsSync(fromRoot('public', path))))
  if (!names) result.problems.push('src/generated/arbol/names-es.json: falta (entrega X3); sin él no se comprueban los nombres en español')
  return { ...result, skipped: false }
}

if (isMain(import.meta.url)) {
  const { problems, lowEvRivalSets, skipped } = await validateArbolFiles()
  if (skipped) console.log('Árbol: aún sin datos (data/arbol/).')
  else {
    console.log(`Árbol: sets rivales por debajo de ${readJson(ARBOL_RULES).fullEvTotal} EV (revisar con Jose): ${lowEvRivalSets.length ? lowEvRivalSets.join(', ') : 'ninguno'}`)
    if (problems.length) {
      console.error(`\nÁrbol: ${problems.length} problemas:`)
      for (const problem of problems) console.error(`  - ${problem}`)
      process.exitCode = 1
    } else console.log('Árbol: datos válidos.')
  }
}
