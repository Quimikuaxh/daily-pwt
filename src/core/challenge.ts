import { NEUTRAL_NATURE } from './constants'
import { ATTACKLESS_FROM, BST_WINDOW_2_FROM, GENDERS_FROM, hasAttack, HIDDEN_POWER_60_FROM, HIDDEN_POWER_FIXED_POWER, LAUNCH_DATE, LAUNCH_OPENING, NO_SYNERGY_TAG, POOL_RULES_FROM, PWT_FIXED_DAYS, SIGNATURE_LAST_FROM, TEAM_RULES_2_FROM } from './launch'
import { rivalForDay, type TrainerTraits } from './bag'
import { pwtDayIndex } from './dailyMode'
import { challengeNumber } from './date'
import { DataError } from './errors'
import { Prng, deriveSeed } from './prng'
import { buildPlayerTeam, poolWithoutRival, TEAM_RULES_1, TEAM_RULES_2, TEAM_RULES_3, withGenders } from './team'
import type { Challenge, GameData, PokemonSet, ResolvedSet, TeamVariant, Trainer } from './types'

const SEED_PREFIX = 'daily-pwt:v1:'

function uniqueVariants(variants: readonly TeamVariant[]): TeamVariant[] {
  const seenTeams = new Set<string>()
  return variants.filter((variant) => {
    const key = JSON.stringify(variant.team)
    if (seenTeams.has(key)) return false
    seenTeams.add(key)
    return true
  })
}

export function spanishName(data: GameData, speciesId: string): string {
  const name = data.names.species[speciesId]
  if (!name) throw new DataError(`Falta el nombre en español del Pokémon «${speciesId}».`)
  return name
}

function resolveRivalSet(set: PokemonSet, trainer: Trainer, abilityRng: Prng, data: GameData): ResolvedSet {
  const ivs = { hp: trainer.ivs, atk: trainer.ivs, def: trainer.ivs, spa: trainer.ivs, spd: trainer.ivs, spe: trainer.ivs }
  const resolved: ResolvedSet = {
    species: set.species,
    nameEs: spanishName(data, set.species),
    level: 50,
    item: set.item,
    ability: abilityRng.pick(set.abilities),
    moves: [...set.moves] as ResolvedSet['moves'],
    nature: set.nature ?? NEUTRAL_NATURE,
    ivs,
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...set.evs },
  }
  if (set.gender) resolved.gender = set.gender
  return resolved
}

export function withFixedHiddenPower(team: ResolvedSet[]): ResolvedSet[] {
  return team.map((set) => (set.moves.includes('hiddenpower') ? { ...set, hiddenPowerPower: HIDDEN_POWER_FIXED_POWER } : set))
}

function putLeadFirst(team: ResolvedSet[], trainer: Trainer, leadRng: Prng): ResolvedSet[] {
  let leadIndex: number
  if (trainer.alwaysLeadsWith) {
    leadIndex = team.findIndex((member) => member.species === trainer.alwaysLeadsWith)
    if (leadIndex < 0) {
      throw new DataError(`El entrenador «${trainer.nameEs}» siempre saca primero a «${trainer.alwaysLeadsWith}», que no está en su equipo.`)
    }
  } else {
    leadIndex = leadRng.nextInt(team.length)
  }
  return [team[leadIndex], ...team.filter((_, index) => index !== leadIndex)]
}

/** El insignia (`alwaysLeadsWith`) pasa al último puesto y abre otro, sorteado con el flujo `lead`, que con regla fija no se usaba. */
function putSignatureLast(team: ResolvedSet[], signature: string, leadRng: Prng): ResolvedSet[] {
  const others = team.filter((member) => member.species !== signature)
  const lead = others[leadRng.nextInt(others.length)]
  return [lead, ...others.filter((member) => member !== lead), ...team.filter((member) => member.species === signature)]
}

/** Resuelve los sets PWT de un rival a partir de un flujo propio. */
export function resolvePwtRival(data: GameData, trainerId: string, seed: string, variantId?: string): Pick<Challenge, 'trainer' | 'variant' | 'rivalTeam'> {
  const trainer = data.trainers.find((candidate) => candidate.id === trainerId)
  if (!trainer) throw new DataError(`El entrenador «${trainerId}» no existe en los datos.`)

  const variants = uniqueVariants(trainer.variants)
  if (variants.length === 0) throw new DataError(`El entrenador «${trainer.nameEs}» no tiene equipos.`)
  const variant = variantId === undefined
    ? variants[new Prng(deriveSeed(seed, 'variant')).nextInt(variants.length)]
    : variants.find((candidate) => candidate.id === variantId)
  if (!variant) throw new DataError(`El entrenador «${trainer.nameEs}» no tiene la variante «${variantId}».`)

  const abilityRng = new Prng(deriveSeed(seed, 'abilities'))
  const resolvedTeam = variant.team.map((set) => resolveRivalSet(set, trainer, abilityRng, data))
  const rivalTeam = putLeadFirst(resolvedTeam, trainer, new Prng(deriveSeed(seed, 'lead')))
  const challengeTrainer: Challenge['trainer'] = {
    id: trainer.id,
    nameEs: trainer.nameEs,
    gender: trainer.gender ?? 'M',
    category: trainer.category,
    region: trainer.region,
    sprite: trainer.sprite,
  }
  if (trainer.specialtyType) challengeTrainer.specialtyType = trainer.specialtyType

  return {
    trainer: challengeTrainer,
    variant: { id: variant.id, sourceTournament: variant.sourceTournament, sourceUrl: variant.sourceUrl },
    rivalTeam,
  }
}

/** Qué reto construir: entrenador y variante opcional se eligen por id; la fecha aporta número y semillas (DEC-17). */
export type ChallengeSelection = { date: string; trainerId: string; variantId?: string }

// Rasgos de cada entrenador para el reparto de la bolsa (DEC-62), uno por juego de datos (la bolsa los memoriza por identidad).
const traitsCache = new WeakMap<readonly Trainer[], TrainerTraits>()
function trainerTraits(trainers: readonly Trainer[]): TrainerTraits {
  let traits = traitsCache.get(trainers)
  if (!traits) {
    traits = Object.fromEntries(trainers.map((trainer) => [trainer.id, { champion: trainer.category === 'champion', region: trainer.region }]))
    traitsCache.set(trainers, traits)
  }
  return traits
}

/** Reto del día: función pura de (fecha, datos). El entrenador sale de la bolsa (DEC-03) con el reparto de DEC-62. */
export function getDailyChallenge(date: string, data: GameData): Challenge {
  const dayNumber = pwtDayIndex(date)
  const drawn = rivalForDay(dayNumber, data.rosterSchedule, LAUNCH_OPENING, trainerTraits(data.trainers))
  const fixed = PWT_FIXED_DAYS[date]
  // Los datos de prueba con otro roster no tienen por qué incluir al fijado.
  return challengeFor({ date, trainerId: data.trainers.some((trainer) => trainer.id === fixed) ? fixed : drawn }, data)
}

/**
 * Reto con entrenador (y variante) elegidos por id, sin pasar por la bolsa ni depender de LAUNCH_DATE salvo para `number`.
 * Es lo que usan los ganchos de prueba y los tests que necesitan un rival concreto. Sin `variantId`, la variante sale del PRNG de la fecha.
 */
export function challengeFor({ date, trainerId, variantId }: ChallengeSelection, data: GameData): Challenge {
  const daySeed = SEED_PREFIX + date

  const { trainer, variant, rivalTeam } = resolvePwtRival(data, trainerId, daySeed, variantId)

  // Desde `POOL_RULES_FROM`, sin los sets del PWT sin sinergia (Jose, 04/11/2026).
  const fullPool = poolWithoutRival(data.playerSets, trainer.id)
  const synergic = date >= POOL_RULES_FROM ? fullPool.filter((set) => !set.tags?.includes(NO_SYNERGY_TAG)) : fullPool
  // Desde `ATTACKLESS_FROM`, sin los sets sin ningún ataque (Jose, 09/12/2026; DEC-125).
  const pool = date >= ATTACKLESS_FROM ? synergic.filter((set) => hasAttack(set, data.dex.moves)) : synergic
  const player = buildPlayerTeam(pool, rivalTeam, new Prng(deriveSeed(daySeed, 'player')), data.dex, teamRulesFor(date))
  const namedPlayerTeam = player.team.map((member) => ({ ...member, nameEs: spanishName(data, member.species) }))
  // Géneros (Jose, 03/11/2026): con su propio flujo del PRNG, para no mover nada más del reto; desde `GENDERS_FROM`.
  const genderRng = date >= GENDERS_FROM ? new Prng(deriveSeed(daySeed, 'gender')) : null
  const gendered = { rival: genderRng ? withGenders(rivalTeam, data.dex, genderRng) : rivalTeam, player: genderRng ? withGenders(namedPlayerTeam, data.dex, genderRng) : namedPlayerTeam }
  // Poder Oculto a potencia fija desde `HIDDEN_POWER_60_FROM` (Jose, 14/11/2026; DEC-100): no usa el PRNG, no mueve nada más.
  const fixedHiddenPower = date >= HIDDEN_POWER_60_FROM
  const powered = fixedHiddenPower ? withFixedHiddenPower(gendered.rival) : gendered.rival
  // Al final, para que el resto del reto salga igual que sin la regla.
  const signature = date >= SIGNATURE_LAST_FROM ? data.trainers.find((candidate) => candidate.id === trainerId)?.alwaysLeadsWith : undefined
  const finalRivalTeam = signature ? putSignatureLast(powered, signature, new Prng(deriveSeed(daySeed, 'lead'))) : powered
  const playerTeam = fixedHiddenPower ? withFixedHiddenPower(gendered.player) : gendered.player

  return {
    number: challengeNumber(date, LAUNCH_DATE),
    date,
    dataVersion: data.dataVersion,
    trainer,
    variant,
    rivalTeam: finalRivalTeam,
    playerTeam,
    meta: { teamAttempts: player.attempts, relaxedRules: player.relaxed },
  }
}

/** Reglas del equipo del jugador de cada fecha (`launch.ts`): los retos ya publicados conservan las suyas. */
function teamRulesFor(date: string) {
  if (date >= BST_WINDOW_2_FROM) return TEAM_RULES_3
  return date >= TEAM_RULES_2_FROM ? TEAM_RULES_2 : TEAM_RULES_1
}
