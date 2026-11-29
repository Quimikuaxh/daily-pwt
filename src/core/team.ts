import pwtRules from './pwt-rules.json'
import { NEUTRAL_NATURE, TEAM_SIZE } from './constants'
import { DataError } from './errors'
import { Prng } from './prng'
import { typeEffectiveness } from './typeChart'
import type { DexData, PokemonSet, ResolvedSet, StatsTable } from './types'

export const MAX_TEAM_ATTEMPTS = 1000
const MIN_DISTINCT_TYPES = 4
const TEAM_REPAIR_ATTEMPT = 100
/** RF-13b: suma de estadísticas base de los 6 Pokémon (reglas anteriores a `TEAM_RULES_2_FROM`). */
export const MIN_BASE_STAT_TOTAL = 3060
/** RF-13d: la suma del jugador va de la del rival − `below` a la del rival + `above`. */
export type BstWindow = { below: number; above: number }
/** RF-13d desde `TEAM_RULES_2_FROM` hasta `BST_WINDOW_2_FROM`: rival − 180 a rival + 240. */
export const BST_WINDOW_1: BstWindow = { below: 180, above: 240 }
/** RF-13d desde `BST_WINDOW_2_FROM` (Jose, 09/11/2026). */
export const BST_WINDOW_2: BstWindow = { below: 90, above: 270 }
/** RF-13c: cada tipo de un Pokémon de doble tipo cuenta. */
export const MAX_POKEMON_PER_TYPE = 2

/** Legendarios prohibidos en el PWT (PRD §6). Lista explícita: los tags de @pkmn vetarían también legendarios legales. Vive en src/core/pwt-rules.json, que también lee scripts/build-player-sets.mjs. */
const FORBIDDEN_SPECIES: readonly string[] = pwtRules.forbiddenSpecies

// Las formas llevan el id base como prefijo (kyuremblack, deoxysattack); 'mew' lo compartiría con Mewtwo, que ya está en la lista.
export function isForbiddenSpecies(speciesId: string): boolean {
  return FORBIDDEN_SPECIES.some((forbidden) => speciesId === forbidden || (forbidden !== 'mew' && speciesId.startsWith(forbidden)))
}

const ZERO_STATS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }

/** Clave de «misma especie» (RF-12): con `distinctBaseSpecies` (RF-12b), las formas cuentan como su especie base. */
type SpeciesKey = (speciesId: string) => string

/**
 * Tope de objetos de una clase por equipo (Daily Battle Tree: una megapiedra y un cristal Z, porque solo se usa uno de cada por combate).
 * `kind` da la clase de un objeto o `null` si no tiene tope.
 */
export type ItemLimits = { kind: (itemId: string) => string | null; max: Readonly<Record<string, number>> }

function withinItemLimits(team: readonly PokemonSet[], limits: ItemLimits | undefined): boolean {
  if (!limits) return true
  const counts = new Map<string, number>()
  for (const set of team) {
    const kind = limits.kind(set.item)
    if (kind === null) continue
    const count = (counts.get(kind) ?? 0) + 1
    if (count > (limits.max[kind] ?? Infinity)) return false
    counts.set(kind, count)
  }
  return true
}

function pickDistinctSets(shuffled: readonly PokemonSet[], speciesKey: SpeciesKey, limits?: ItemLimits): PokemonSet[] {
  const chosen: PokemonSet[] = []
  const species = new Set<string>()
  const items = new Set<string>()
  for (const set of shuffled) {
    const key = speciesKey(set.species)
    if (species.has(key) || items.has(set.item)) continue
    if (limits && !withinItemLimits([...chosen, set], limits)) continue
    chosen.push(set)
    species.add(key)
    items.add(set.item)
    if (chosen.length === TEAM_SIZE) break
  }
  return chosen
}

function distinctTypeCount(team: readonly PokemonSet[], dex: DexData): number {
  return new Set(team.flatMap((set) => dex.species[set.species].types)).size
}

export function baseStatTotalOf(team: readonly PokemonSet[], dex: DexData): number {
  return team.reduce((total, set) => total + Object.values(dex.species[set.species].baseStats).reduce((sum, stat) => sum + stat, 0), 0)
}

function maxPokemonSharingAType(team: readonly PokemonSet[], dex: DexData): number {
  const countByType = new Map<string, number>()
  for (const set of team) {
    for (const type of dex.species[set.species].types) countByType.set(type, (countByType.get(type) ?? 0) + 1)
  }
  return Math.max(...countByType.values())
}

function hasSuperEffectiveMove(team: readonly PokemonSet[], rivalTeam: readonly ResolvedSet[], dex: DexData): boolean {
  const rivalTypeLists = rivalTeam.map((rival) => dex.species[rival.species]?.types ?? [])
  return team.some((set) =>
    set.moves.some((moveId) => {
      const move = dex.moves[moveId]
      if (!move || move.category === 'Status' || move.basePower <= 0) return false
      return rivalTypeLists.some((types) => typeEffectiveness(move.type, types, dex.typeChart) >= 2)
    }),
  )
}

function resolvePlayerSet(set: PokemonSet, dex: DexData, rng: Prng, ivs: StatsTable, keepTraining = false): ResolvedSet {
  const resolved: ResolvedSet = {
    species: set.species,
    // Nombre del dex como provisional; getDailyChallenge lo sustituye por el nombre en español.
    nameEs: dex.species[set.species].name,
    level: 50,
    item: set.item,
    ability: rng.pick(set.abilities),
    moves: [...set.moves] as ResolvedSet['moves'],
    nature: set.nature ?? NEUTRAL_NATURE,
    ivs: { ...ivs },
    evs: keepTraining ? { ...ZERO_STATS, ...set.evs } : { ...ZERO_STATS },
  }
  if (set.gender) resolved.gender = set.gender
  return resolved
}

export type PlayerTeamResult = { team: ResolvedSet[]; attempts: number; relaxed: string[] }

/**
 * Reglas del equipo según la fecha (`TEAM_RULES_2_FROM`, `BST_WINDOW_2_FROM`): `distinctBaseSpecies`, RF-12b (antes, solo id distinto), y
 * `bstWindow`, la ventana de RF-13d (`null`: RF-13b, ≥ 3060).
 */
export type PlayerTeamOptions = {
  distinctBaseSpecies: boolean
  bstWindow: BstWindow | null
  repairOutOfRange?: boolean
  /** Especies prohibidas; por defecto, las del PWT (`pwt-rules.json`). */
  isForbidden?: (speciesId: string) => boolean
  /** Conserva los EV del set (el Árbol los publica; PRD §0, «Daily Battle Tree»). Por defecto, EV 0 como en el PWT. */
  keepTraining?: boolean
  itemLimits?: ItemLimits
}
export const TEAM_RULES_1: PlayerTeamOptions = { distinctBaseSpecies: false, bstWindow: null }
export const TEAM_RULES_2: PlayerTeamOptions = { distinctBaseSpecies: true, bstWindow: BST_WINDOW_1 }
export const TEAM_RULES_3: PlayerTeamOptions = { distinctBaseSpecies: true, bstWindow: BST_WINDOW_2, repairOutOfRange: true }

/** Rango de suma de estadísticas base aceptado y la regla que lo fija. */
type BstRange = { min: number; max: number; rule: 'RF-13b' | 'RF-13d' }

function bstRange(rivalTeam: readonly ResolvedSet[], dex: DexData, window: BstWindow | null): BstRange {
  if (!window) return { min: MIN_BASE_STAT_TOTAL, max: Infinity, rule: 'RF-13b' }
  const rival = rivalTeam.reduce((total, set) => total + Object.values(dex.species[set.species]?.baseStats ?? {}).reduce((sum, stat) => sum + stat, 0), 0)
  return { min: rival - window.below, max: rival + window.above, rule: 'RF-13d' }
}

/** Distancia de una suma al rango (0 si está dentro). */
const distanceToRange = (total: number, range: BstRange) => Math.max(range.min - total, total - range.max, 0)

/** Busca un equipo dentro del rango cambiando un solo set del mejor sorteo. */
function repairBst(
  team: readonly PokemonSet[],
  candidates: readonly PokemonSet[],
  range: BstRange,
  speciesKey: SpeciesKey,
  dex: DexData,
  limits?: ItemLimits,
): PokemonSet[] | undefined {
  for (let index = 0; index < team.length; index++) {
    const rest = team.filter((_, position) => position !== index)
    const subtotal = baseStatTotalOf(rest, dex)
    const species = new Set(rest.map((set) => speciesKey(set.species)))
    const items = new Set(rest.map((set) => set.item))
    for (const candidate of candidates) {
      if (species.has(speciesKey(candidate.species)) || items.has(candidate.item)) continue
      if (distanceToRange(subtotal + baseStatTotalOf([candidate], dex), range) !== 0) continue
      const repaired = [...team]
      repaired[index] = candidate
      if (!withinItemLimits(repaired, limits)) continue
      if (distinctTypeCount(repaired, dex) >= MIN_DISTINCT_TYPES && maxPokemonSharingAType(repaired, dex) <= MAX_POKEMON_PER_TYPE) return repaired
    }
  }
}

/**
 * Elige 6 sets del pool con el PRNG dado (RF-10..16). Cada intento baraja de nuevo el pool con el mismo flujo.
 * Los IV del jugador son los del rival del día (20 contra líderes, 25 contra campeones, 30 contra Rojo; RF-16), EV 0 y naturaleza Seria.
 * Orden de relajación tras MAX_TEAM_ATTEMPTS intentos sin equipo que cumpla todo: primero RF-14 (movimiento ×2); si no hay equipo ni así,
 * también la regla de suma de estadísticas base (RF-13b, ≥ 3060, con el primer equipo que la incumple; o RF-13d, la ventana del rival, con
 * el equipo de suma más cercana a ella, decisión de Jose del 28/10/2026). `relaxed` es `['RF-13b']` o `['RF-13d']` si el equipo sí tiene
 * movimiento ×2, o `['RF-14', …]`. RF-12, RF-13 y RF-13c (máximo 2 Pokémon por tipo) no se relajan nunca: sin solución, error de datos.
 */
export function buildPlayerTeam(
  pool: readonly PokemonSet[],
  rivalTeam: readonly ResolvedSet[],
  rng: Prng,
  dex: DexData,
  options: PlayerTeamOptions = TEAM_RULES_3,
): PlayerTeamResult {
  const speciesKey: SpeciesKey = options.distinctBaseSpecies ? (speciesId) => dex.species[speciesId]?.baseSpecies ?? speciesId : (speciesId) => speciesId
  const forbidden = options.isForbidden ?? isForbiddenSpecies
  const candidates = pool.filter((set) => {
    const species = dex.species[set.species]
    return species && !species.nfe && !forbidden(set.species)
  })

  const distinctSpecies = new Set(candidates.map((set) => speciesKey(set.species))).size
  const distinctItems = new Set(candidates.map((set) => set.item)).size
  if (distinctSpecies < TEAM_SIZE || distinctItems < TEAM_SIZE) {
    throw new DataError(
      `El pool del jugador no tiene suficientes Pokémon válidos: hacen falta ${TEAM_SIZE} especies y ${TEAM_SIZE} objetos distintos.`,
    )
  }

  const playerIvs = rivalTeam[0]?.ivs
  if (!playerIvs) throw new DataError('El rival no tiene equipo: no se pueden fijar los IV del jugador.')
  const resolve = (set: PokemonSet) => resolvePlayerSet(set, dex, rng, playerIvs, options.keepTraining)

  const range = bstRange(rivalTeam, dex, options.bstWindow)
  // Primer equipo que cumple todo salvo RF-14, y el que cumple solo las reglas no relajables con la suma fuera del rango: el primero con
  // RF-13b (como siempre: los retos publicados no cambian) o el de suma más cercana al rango con RF-13d.
  let withoutRf14: PokemonSet[] | undefined
  let outsideRange: { team: PokemonSet[]; distance: number } | undefined
  for (let attempt = 1; attempt <= MAX_TEAM_ATTEMPTS; attempt++) {
    const shuffled = rng.shuffle(candidates)
    const team = pickDistinctSets(shuffled, speciesKey, options.itemLimits)
    if (options.repairOutOfRange && attempt === TEAM_REPAIR_ATTEMPT && outsideRange && !withoutRf14) {
      const repaired = repairBst(outsideRange.team, shuffled, range, speciesKey, dex, options.itemLimits)
      if (repaired && hasSuperEffectiveMove(repaired, rivalTeam, dex)) {
        return { team: repaired.map(resolve), attempts: attempt, relaxed: [] }
      }
      withoutRf14 = repaired
    }
    if (team.length < TEAM_SIZE || distinctTypeCount(team, dex) < MIN_DISTINCT_TYPES) continue
    if (maxPokemonSharingAType(team, dex) > MAX_POKEMON_PER_TYPE) continue
    const distance = distanceToRange(baseStatTotalOf(team, dex), range)
    if (distance > 0) {
      if (!outsideRange || (range.rule === 'RF-13d' && distance < outsideRange.distance)) outsideRange = { team, distance }
      continue
    }
    if (hasSuperEffectiveMove(team, rivalTeam, dex)) {
      return { team: team.map(resolve), attempts: attempt, relaxed: [] }
    }
    withoutRf14 ??= team
  }

  if (withoutRf14) {
    return { team: withoutRf14.map(resolve), attempts: MAX_TEAM_ATTEMPTS, relaxed: ['RF-14'] }
  }
  if (outsideRange) {
    const relaxed = hasSuperEffectiveMove(outsideRange.team, rivalTeam, dex) ? [range.rule] : ['RF-14', range.rule]
    return { team: outsideRange.team.map(resolve), attempts: MAX_TEAM_ATTEMPTS, relaxed }
  }
  throw new DataError(
    `No se pudo formar un equipo del jugador válido en ${MAX_TEAM_ATTEMPTS} intentos: revisa el pool (mínimo ${MIN_DISTINCT_TYPES} tipos distintos y como máximo ${MAX_POKEMON_PER_TYPE} Pokémon de un mismo tipo).`,
  )
}

export const sourceTagOf = (trainerId: string): string => `source:${trainerId}`

/** Pool provisional sin los sets procedentes del rival del día (RF-11). */
export function poolWithoutRival(pool: readonly PokemonSet[], rivalTrainerId: string): PokemonSet[] {
  const rivalTag = sourceTagOf(rivalTrainerId)
  return pool.filter((set) => !set.tags?.includes(rivalTag))
}

/**
 * Género de cada Pokémon que no lo trae fijado (Jose, 03/11/2026): con la proporción de machos de su especie (`maleRatio`); sin género
 * (`null`) o sin el dato, ninguno. Un número del PRNG por Pokémon con género variable, en el orden del equipo: determinista por reto.
 */
export function withGenders(team: readonly ResolvedSet[], dex: DexData, rng: Prng): ResolvedSet[] {
  return team.map((set) => {
    if (set.gender) return set
    const ratio = dex.species[set.species]?.maleRatio
    if (ratio === null || ratio === undefined) return set
    const gender = ratio >= 1 ? 'M' : ratio <= 0 ? 'F' : rng.next() < ratio ? 'M' : 'F'
    return { ...set, gender }
  })
}
