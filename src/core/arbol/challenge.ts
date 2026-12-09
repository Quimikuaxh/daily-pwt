/**
 * Reto del Daily Battle Tree (docs/ARBOL-BATALLA.md §1 y §2.1): función pura de (fecha, datos), con las reglas del PWT salvo lo que el
 * diseño cambia. El equipo rival son seis especies distintas de su pool del Árbol, con un set de cada una; el del jugador sale del pool de
 * Gen 7 con las reglas RF-12/13 del PWT, sus EV y naturaleza, y como mucho una megapiedra y un cristal Z.
 */
import arbolRules from './arbol-rules.json'
import { rivalForDay, type TrainerTraits } from '../bag'
import { challengeNumber } from '../date'
import { DataError } from '../errors'
import { ARBOL_BETA_DATE, ARBOL_LAUNCH_DATE, ATTACKLESS_FROM, hasAttack, LAUNCH_DATE, NO_SYNERGY_TAG } from '../launch'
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

/**
 * Equipo rival: baraja las especies distintas de su pool (las formas cuentan como una) y toma seis; de cada una, un set al azar. El
 * primero sale primero: el orden ya es aleatorio, así que no hace falta otro sorteo del inicial.
 */
export function pickRivalSets(trainer: ArbolTrainer, dex: DexData, seed: string): ArbolSet[] {
  const bySpecies = new Map<string, ArbolSet[]>()
  // Rojo y Azul solo con sus sets del combate 50 (`super`): los del 20 son de tanteo y desentonan en un reto diario
  // (Jose, 03/12/2026). Se conservan en los datos, fieles al juego; las completaciones no llevan tier y siguen entrando.
  for (const set of trainer.pool.filter((candidate) => candidate.poolTier !== 'normal')) {
    const key = baseSpeciesOf(dex, set.species)
    bySpecies.set(key, [...(bySpecies.get(key) ?? []), set])
  }
  if (bySpecies.size < TEAM_SIZE) throw new DataError(`«${trainer.nameEs}» tiene ${bySpecies.size} especies en su pool; hacen falta ${TEAM_SIZE}.`)
  const species = new Prng(deriveSeed(seed, 'rival-species')).shuffle([...bySpecies.keys()].sort()).slice(0, TEAM_SIZE)
  const setRng = new Prng(deriveSeed(seed, 'rival-sets'))
  return species.map((key) => setRng.pick(bySpecies.get(key)!))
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
  const trainerId = rivalForDay(day, data.rosterSchedule, [], trainerTraits(data.trainers), BAG_SEED_PREFIX)
  return arbolChallengeFor(date, trainerId, data)
}

/** Reto con el rival elegido por id (ganchos de prueba y tests); la fecha da el número y las semillas. */
export function arbolChallengeFor(date: string, trainerId: string, data: ArbolGameData): ArbolChallenge {
  const trainer = data.trainers.find((candidate) => candidate.id === trainerId)
  if (!trainer) throw new DataError(`El rival «${trainerId}» no existe en los datos del Árbol.`)
  const seed = SEED_PREFIX + date

  const rivalSets = pickRivalSets(trainer, data.dex, seed)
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

  return {
    number: challengeNumber(date, date < ARBOL_LAUNCH_DATE ? ARBOL_BETA_DATE : LAUNCH_DATE),
    date,
    dataVersion: data.dataVersion,
    trainer: { id: trainer.id, nameEs: trainer.nameEs, gender: trainer.gender, category: trainer.category, classEs: trainer.classEs, sprite: trainer.sprite, music: trainer.music },
    rivalSetIds: rivalSets.map((set) => set.id),
    rivalTeam: withGenders(rivalTeam, data.dex, genderRng),
    playerTeam: withGenders(playerTeam, data.dex, genderRng),
    meta: { teamAttempts: player.attempts, relaxedRules: player.relaxed },
  }
}
