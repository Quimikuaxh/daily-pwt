/**
 * Reto del Daily Battle Tree (docs/ARBOL-BATALLA.md §1 y §2.1): función pura de (fecha, datos), con las reglas del PWT salvo lo que el
 * diseño cambia. El equipo rival son seis especies distintas de su pool del Árbol, con un set de cada una; el del jugador sale del pool de
 * Gen 7 con las reglas RF-12/13 del PWT y como mucho una megapiedra y un cristal Z. Desde `ARBOL_UNTRAINED_FROM`, los dos bandos sin EV y con
 * naturaleza Seria, como el PWT (DEC-133); antes, los EV y la naturaleza de cada set.
 */
import arbolRules from './arbol-rules.json'
import { rivalForDay, type TrainerTraits } from '../bag'
import { challengeNumber } from '../date'
import { NEUTRAL_NATURE } from '../constants'
import { DataError } from '../errors'
import { ARBOL_BETA_DATE, ARBOL_LAUNCH_DATE, ARBOL_RETIRED_FROM, ARBOL_UNTRAINED_FROM, ATTACKLESS_FROM, hasAttack, LAUNCH_DATE, NO_SYNERGY_TAG, SIGNATURE_LAST_FROM } from '../launch'
import { arbolBetaDayIndex, arbolDayIndex } from '../dailyMode'
import { Prng, deriveSeed } from '../prng'
import { buildPlayerTeam, TEAM_RULES_3, withGenders, type ItemLimits } from '../team'
import type { DexData, ResolvedSet } from '../types'
import type { ArbolChallenge, ArbolGameData, ArbolSet, ArbolTrainer } from './types'

const SEED_PREFIX = 'daily-arbol:v1:'
const BAG_SEED_PREFIX = 'daily-arbol:v1:bag:'
const TEAM_SIZE = arbolRules.teamSize

/** Megapiedras (`charizarditex`, `gardevoirite`…; no la Mineral Evolutivo) y cristales Z (`firiumz`, `pikaniumz`…): en Gen 7 los ids siguen esa forma. */
export function arbolItemKind(itemId: string): 'megaStone' | 'zCrystal' | null {
  if (/iumz$/.test(itemId)) return 'zCrystal'
  if (/(ite|itex|itey)$/.test(itemId) && itemId !== 'eviolite') return 'megaStone'
  return null
}

export const ARBOL_ITEM_LIMITS: ItemLimits = { kind: arbolItemKind, max: { megaStone: arbolRules.maxMegaStones, zCrystal: arbolRules.maxZCrystals } }

const ZERO_EVS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }

/** Sin entrenamiento, como el PWT (DEC-133): 0 EV y naturaleza Seria; IV, objeto, habilidad, movimientos y género no cambian. */
const untrained = <T extends ResolvedSet>(set: T): T => ({ ...set, nature: NEUTRAL_NATURE, evs: { ...ZERO_EVS } })

const baseSpeciesOf = (dex: DexData, speciesId: string) => dex.species[speciesId]?.baseSpecies ?? speciesId

/** Prohibidas en el Árbol (las 39 especies especiales), con sus formas. */
export const isForbiddenInArbol = (dex: DexData) => (speciesId: string) => arbolRules.forbiddenSpecies.includes(baseSpeciesOf(dex, speciesId))

function spanishName(data: ArbolGameData, speciesId: string): string {
  const name = data.names.species[speciesId]
  if (!name) throw new DataError(`Falta el nombre en español del Pokémon «${speciesId}».`)
  return name
}

function resolveRivalSet(set: ArbolSet, trainer: ArbolTrainer, abilityRng: Prng, data: ArbolGameData): ResolvedSet {
  const iv = trainer.ivs
  return {
    species: set.species,
    nameEs: spanishName(data, set.species),
    level: 50,
    item: set.item,
    ability: abilityRng.pick(set.abilities),
    moves: [...set.moves] as ResolvedSet['moves'],
    nature: set.nature,
    ivs: { hp: iv, atk: iv, def: iv, spa: iv, spd: iv, spe: iv },
    evs: { ...set.evs },
  }
}

/** Clave del legendario insignia de un jefe en el sorteo de especies. */
const SIGNATURE = 'insignia'

/**
 * Equipo rival: baraja las especies distintas de su pool (las formas cuentan como una) y toma seis; de cada una, un set al azar. El
 * primero sale primero: el orden ya es aleatorio, así que no hace falta otro sorteo del inicial. El legendario insignia de un jefe
 * (`allowedForbidden`; si tiene dos, cuentan como una sola opción) va en todos sus equipos. `limitItems`: como mucho una megapiedra y un
 * cristal Z equipados (DEC-131); los 14 rivales originales no lo aplican, para no cambiar sus equipos.
 */
export function pickRivalSets(trainer: ArbolTrainer, dex: DexData, seed: string, limitItems = true): ArbolSet[] {
  const bySpecies = new Map<string, ArbolSet[]>()
  const signature = (arbolRules.allowedForbidden as Record<string, string[]>)[trainer.id] ?? []
  // Rojo y Azul solo con sus sets del combate 50 (`super`): los del 20 son de tanteo y desentonan en un reto diario
  // (Jose, 03/12/2026). Se conservan en los datos, fieles al juego; las completaciones no llevan tier y siguen entrando.
  for (const set of trainer.pool.filter((candidate) => candidate.poolTier !== 'normal')) {
    const base = baseSpeciesOf(dex, set.species)
    const key = signature.includes(set.species) ? SIGNATURE : base
    bySpecies.set(key, [...(bySpecies.get(key) ?? []), set])
  }
  if (bySpecies.size < TEAM_SIZE) throw new DataError(`«${trainer.nameEs}» tiene ${bySpecies.size} especies en su pool; hacen falta ${TEAM_SIZE}.`)
  const shuffled = new Prng(deriveSeed(seed, 'rival-species')).shuffle([...bySpecies.keys()].sort())
  // El legendario de un jefe entra siempre, y el último (DEC-132).
  const species = bySpecies.has(SIGNATURE)
    ? [...shuffled.filter((key) => key !== SIGNATURE).slice(0, TEAM_SIZE - 1), SIGNATURE]
    : shuffled.slice(0, TEAM_SIZE)
  const setRng = new Prng(deriveSeed(seed, 'rival-sets'))
  if (!limitItems) return species.map((key) => setRng.pick(bySpecies.get(key)!))
  // Búsqueda acotada por seis huecos; barajar una vez mantiene el resultado determinista.
  const candidates = species.map(key => setRng.shuffle(bySpecies.get(key)!))
  const selected: ArbolSet[] = []
  function fill(index: number, mega: number, z: number): boolean {
    if (index === TEAM_SIZE) return true
    for (const set of candidates[index]) {
      const kind = arbolItemKind(set.item)
      const nextMega = mega + Number(kind === 'megaStone'), nextZ = z + Number(kind === 'zCrystal')
      if (nextMega > arbolRules.maxMegaStones || nextZ > arbolRules.maxZCrystals) continue
      selected.push(set)
      if (fill(index + 1, nextMega, nextZ)) return true
      selected.pop()
    }
    return false
  }
  if (!fill(0, 0, 0)) throw new DataError(`«${trainer.nameEs}» no puede formar un equipo con los límites de mega/Z.`)
  return selected
}

/** El insignia pasa al último puesto, sin obligar a la IA a guardarlo. Si ese día no está en el equipo, el orden no cambia. */
function putSignatureLast<T extends { set: ResolvedSet }>(team: T[], signature: string | undefined): T[] {
  return [...team.filter(({ set }) => set.species !== signature), ...team.filter(({ set }) => set.species === signature)]
}

const traitsCache = new WeakMap<readonly ArbolTrainer[], TrainerTraits>()
function trainerTraits(trainers: readonly ArbolTrainer[]): TrainerTraits {
  let traits = traitsCache.get(trainers)
  if (!traits) {
    // Las Leyendas se reparten como los campeones del PWT (DEC-62): no salen seguidas.
    traits = Object.fromEntries(trainers.map((trainer) => [trainer.id, { champion: trainer.category === 'legend', region: null }]))
    traitsCache.set(trainers, traits)
  }
  return traits
}

/** Reto del día del Daily Battle Tree: rival de la bolsa propia del modo (DEC-03, con su semilla) y equipos del día. */
export function getArbolChallenge(date: string, data: ArbolGameData): ArbolChallenge {
  const day = date < ARBOL_LAUNCH_DATE ? arbolBetaDayIndex(date) : arbolDayIndex(date)
  const drawn = rivalForDay(day, data.rosterSchedule, [], trainerTraits(data.trainers), BAG_SEED_PREFIX)
  // Un retirado cede su día sin volver a barajar el ciclo: los demás días no cambian (DEC-135).
  const substitute = date >= ARBOL_RETIRED_FROM ? (arbolRules.retiredSubstitutes as Record<string, string>)[drawn] : undefined
  return arbolChallengeFor(date, substitute ?? drawn, data)
}

/** Reto con el rival elegido por id (ganchos de prueba y tests); la fecha da el número y las semillas. */
export function arbolChallengeFor(date: string, trainerId: string, data: ArbolGameData): ArbolChallenge {
  const trainer = data.trainers.find((candidate) => candidate.id === trainerId)
  if (!trainer) throw new DataError(`El rival «${trainerId}» no existe en los datos del Árbol.`)
  const seed = SEED_PREFIX + date

  // Los rivales originales conservan su generación (DEC-131).
  const limitItems = !arbolRules.legacyTrainerIds.includes(trainerId)
  const rivalSets = pickRivalSets(trainer, data.dex, seed, limitItems)
  const abilityRng = new Prng(deriveSeed(seed, 'abilities'))
  const rivalTeam = rivalSets.map((set) => resolveRivalSet(set, trainer, abilityRng, data))

  // Sin los sets del propio rival (RF-11) ni los marcados sin sinergia (DEC-79), como el PWT desde `POOL_RULES_FROM`.
  const rivalTag = `source:tree-${trainer.id}`
  // Desde `ATTACKLESS_FROM`, tampoco los sets sin ningún ataque (Jose, 09/12/2026; DEC-125).
  const pool = data.playerSets.filter((set) => !set.tags?.includes(rivalTag) && !set.tags?.includes(NO_SYNERGY_TAG)
    && (date < ATTACKLESS_FROM || hasAttack(set, data.dex.moves)))
  const player = buildPlayerTeam(pool, rivalTeam, new Prng(deriveSeed(seed, 'player')), data.dex, {
    ...TEAM_RULES_3,
    isForbidden: isForbiddenInArbol(data.dex),
    keepTraining: true,
    itemLimits: ARBOL_ITEM_LIMITS,
  })
  const playerTeam = player.team.map((member) => ({ ...member, nameEs: spanishName(data, member.species) }))
  const genderRng = new Prng(deriveSeed(seed, 'gender'))

  // Al final, para que el resto del reto salga igual que sin la regla (DEC-132).
  const gendered = withGenders(rivalTeam, data.dex, genderRng)
  const signature = date >= SIGNATURE_LAST_FROM ? (arbolRules.signatures as Record<string, string>)[trainer.id] : undefined
  const ordered = putSignatureLast(gendered.map((set, index) => ({ set, id: rivalSets[index].id })), signature)
  const playerWithGenders = withGenders(playerTeam, data.dex, genderRng)
  // Al final, como el insignia: solo cambian EV y naturaleza (DEC-133).
  const untrain = date >= ARBOL_UNTRAINED_FROM

  return {
    number: challengeNumber(date, date < ARBOL_LAUNCH_DATE ? ARBOL_BETA_DATE : LAUNCH_DATE),
    date,
    dataVersion: data.dataVersion,
    trainer: { id: trainer.id, nameEs: trainer.nameEs, gender: trainer.gender, category: trainer.category, classEs: trainer.classEs, sprite: trainer.sprite, music: trainer.music },
    rivalSetIds: ordered.map(({ id }) => id),
    rivalTeam: ordered.map(({ set }) => (untrain ? untrained(set) : set)),
    playerTeam: untrain ? playerWithGenders.map(untrained) : playerWithGenders,
    meta: { teamAttempts: player.attempts, relaxedRules: player.relaxed },
  }
}
