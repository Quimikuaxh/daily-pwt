import type { DailyMode } from '../core/dailyMode'
import type { AiKind, EndReason, EngineEnd } from '../battle/protocol'

/** Oficial = el del día (uno, queda registrado); práctica = ilimitada, no cuenta ni se guarda. */
export type BattleMode = 'official' | 'practice'

/** Decisión del jugador en un combate oficial, en el orden en que se tomó (la elección del inicial va en `battle.leadIndex`). */
/** `mega` y `zmove` solo aparecen (a `true`) en los combates de Gen 7: las decisiones del PWT se guardan igual que antes. */
export type Decision = { type: 'move' | 'switch'; slot: number; mega?: true; zmove?: true } | { type: 'forfeit' }

/** La decisión que se guarda y se reenvía para una elección, sin perder la megaevolución ni el movimiento Z. */
export function decisionOf(choice: { type: 'move' | 'switch'; slot: number; mega?: boolean; zmove?: boolean }): Decision {
  return { type: choice.type, slot: choice.slot, ...(choice.mega ? { mega: true as const } : {}), ...(choice.zmove ? { zmove: true as const } : {}) }
}

/** Estado del combate tras la decisión número `decisions`: sirve para comprobar que la reproducción llega al mismo sitio. */
export type Checkpoint = { decisions: number; turn: number; playerRemaining: number; rivalRemaining: number }

/**
 * `void` = oficial consumido sin victoria ni derrota: el combate guardado no se pudo reanudar (datos distintos, registro corrupto o motor
 * que no reproduce el estado). Gasta el intento del día pero no cuenta como derrota (DEC-43).
 */
export type DayStatus = 'inProgress' | 'won' | 'lost' | 'void'
export type VoidReason = 'replayFailed' | 'dataChanged' | 'corrupt'
/** Cómo acabó el oficial: los del motor y `expired`, el que quedó sin terminar a medianoche de Madrid (RF-80b): derrota. */
export type DayEndReason = EndReason | 'expired'

export type SavedBattle = {
  seed: string
  ai: AiKind
  leadIndex: number
  /**
   * Especies del equipo del jugador en el orden de Hoy al empezar (DEC-129). Al retomar se compara con el reto recalculado: una pestaña con
   * la versión anterior de la web pudo enseñar otro equipo. Falta en los oficiales empezados antes y en los traídos de la cuenta.
   */
  team?: string[]
  decisions: Decision[]
  checkpoint: Checkpoint | null
}

/** Un día con combate oficial: la unidad del historial (estadísticas y rachas de F3 se calculan sobre estas entradas). */
export type DayRecord = {
  mode?: DailyMode
  /** Fecha del reto (YYYY-MM-DD): el «día» del oficial, no la hora a la que se termina. */
  date: string
  challengeNumber: number
  trainerId: string
  variantId: string
  dataVersion: string
  status: DayStatus
  startedAt: string
  finishedAt: string | null
  turns: number | null
  /** Pokémon del jugador en pie al terminar. */
  survivors: number | null
  /** Debilitado o no cada Pokémon del jugador al terminar, en el orden del equipo (casillas de compartir). `null` en los días guardados antes de F3. */
  playerFainted: boolean[] | null
  rivalFainted: number | null
  endReason: DayEndReason | null
  voidReason: VoidReason | null
  /** Solo mientras está en curso: lo necesario para reanudar. Se borra al terminar. */
  battle: SavedBattle | null
}

export type NewOfficial = {
  mode?: DailyMode
  date: string
  challengeNumber: number
  trainerId: string
  variantId: string
  dataVersion: string
  startedAt: string
  battle: Omit<SavedBattle, 'decisions' | 'checkpoint'>
}

/**
 * Repositorio del progreso del jugador. Hoy hay una sola implementación local (`LocalStorageStore`); una cuenta con sesión sería otra
 * implementación de esta misma interfaz. Es síncrona porque la local lo es; si una remota exige asincronía, la interfaz pasa a promesas
 * en un solo sitio (el estado de la aplicación que la usa).
 */
export interface GameStore {
  /** `false` si no hay almacenamiento utilizable (bloqueado, cuota llena): el progreso vive solo mientras la pestaña esté abierta. */
  readonly persistent: boolean
  getDay(date: string): DayRecord | null
  /** Todos los días, de más antiguo a más reciente. */
  listDays(): DayRecord[]
  /** Registra el oficial de `date`. Si ya hay uno (en curso o terminado) no crea otro: devuelve el existente y `created: false`. */
  startOfficial(entry: NewOfficial): { record: DayRecord; created: boolean }
  recordDecision(date: string, decision: Decision): void
  recordCheckpoint(date: string, checkpoint: Checkpoint): void
  finishOfficial(date: string, ended: EngineEnd, finishedAt: string): void
  voidOfficial(date: string, reason: VoidReason, finishedAt: string): void
  /** DEC-129: olvida el oficial en curso de `date` para volver a empezarlo (el equipo cambió con la versión nueva de la web). */
  restartOfficial(date: string): void
  /**
   * RF-80b: los oficiales en curso de días anteriores a `today` pasan a derrota (`expired`), con los turnos y los Pokémon en pie del último
   * estado guardado. Devuelve los que ha cerrado.
   */
  expireOfficials(today: string, finishedAt: string): DayRecord[]
  /** «Borrar datos locales» (Ajustes): olvida todo el historial, también el oficial de hoy. */
  clear(): void
}
