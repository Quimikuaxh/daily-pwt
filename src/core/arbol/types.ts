/**
 * Contrato de datos del Daily Battle Tree (docs/ARBOL-BATALLA.md, §3.3). Los ficheros los generan los scripts `gen:arbol-*`
 * y los valida `scripts/validate-arbol.mjs` (dentro de `npm run validate:data`).
 */
import type { PokemonSet, RosterScheduleEntry, StatsTable, TrainerGender } from '../types'

/** Origen de un set: del pool del Árbol, añadido a un rival que no llega a seis especies (§3.2) o de Smogon Gen 7. */
export type ArbolSetSource = 'tree' | 'completion' | 'smogon' | 'propuesta'

/**
 * Set de Gen 7. Como `PokemonSet`, pero con naturaleza y EV obligatorios (el Árbol y Smogon los publican; PRD §0, «Daily Battle
 * Tree») y un id estable que no cambia al regenerar los datos.
 */
export type ArbolSet = Omit<PokemonSet, 'nature' | 'natureAssumed' | 'evs' | 'evsAssumed'> & {
  /** Único en todo el fichero: `<entrenador>-<especie>-<n>` en los rivales, `<origen>-<especie>-<n>` en el pool del jugador. */
  id: string
  nature: string
  evs: StatsTable
  source: ArbolSetSource
  sourceUrl: string
  /** Solo en las Leyendas: pool del combate 20 (`normal`) o del 50 (`super`). Los dos entran en el sorteo. */
  poolTier?: 'normal' | 'super'
  /** En `completion` y en sets copiados de otro pool: de dónde sale el set (p. ej. `pool de Dexio`) y por qué. */
  origin?: string
}

export type ArbolTrainerCategory = 'legend' | 'special'

export type ArbolTrainer = {
  id: string
  nameEs: string
  nameEn: string
  /** Género gramatical («la Campeona Cintia»). */
  gender: TrainerGender
  category: ArbolTrainerCategory
  /** Clase en español tal como la muestra USUM («Leyenda Batalla», «Entrenadora Pokémon», «Capitán»…). */
  classEs: string
  /** Leyendas 30, especiales 25 (PRD §0, «Daily Battle Tree»). */
  ivs: number
  /** Nombre del fichero en `public/sprites/trainers/arbol/` sin extensión. */
  sprite: string
  /** Id de la pista en el índice de audio del Árbol; `null` hasta que X5 la añada. */
  music: string | null
  pool: ArbolSet[]
}

export type ArbolTrainersFile = {
  dataVersion: string
  trainers: ArbolTrainer[]
  rosterSchedule: RosterScheduleEntry[]
}

export type ArbolPlayerSetsFile = {
  dataVersion: string
  sets: ArbolSet[]
}

/** Datos del modo, cargados aparte del PWT (§2.1). `dex` y `names` son los de Gen 7 de `src/generated/arbol/`. */
export type ArbolGameData = {
  dataVersion: string
  trainers: ArbolTrainer[]
  rosterSchedule: RosterScheduleEntry[]
  playerSets: ArbolSet[]
  dex: import('../types').DexData
  names: import('../types').NamesEs
}

/** Reto del Daily Battle Tree: como el del PWT, sin variante (el equipo rival se sortea de su pool) y con la clase del rival. */
export type ArbolChallenge = {
  number: number
  date: string
  dataVersion: string
  trainer: { id: string; nameEs: string; gender: TrainerGender; category: ArbolTrainerCategory; classEs: string; sprite: string; music: string | null }
  /** Ids de los sets del pool del rival que forman su equipo, en el orden del equipo (el primero sale primero). */
  rivalSetIds: string[]
  rivalTeam: import('../types').ResolvedSet[]
  playerTeam: import('../types').ResolvedSet[]
  meta: { teamAttempts: number; relaxedRules: string[] }
}
