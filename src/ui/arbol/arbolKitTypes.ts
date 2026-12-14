import type { ComponentProps, ReactNode } from 'react'
import type { EngineEnd } from '../../battle/protocol'
import type { ArbolChallenge, ArbolGameData } from '../../core/arbol/types'
import type { Challenge, GameData } from '../../core/types'
import type { DayRecord } from '../../storage/gameStore'
import type { BattleScreen } from '../battle/BattleScreen'
import type { TodayKit } from '../today/TodayScreen'
import type { HistoryItem } from '../../cloud/api'
import type { ArbolHistoryArt } from '../replay/historyArt'

type BattleProps = ComponentProps<typeof BattleScreen>

/**
 * Lo propio del Árbol dentro del daily común (Jose, 11/12/2026: «todas las funcionalidades deben estar exactamente igual sea el árbol o sea
 * el pwt»). Hoy, el combate y Resultado son los del PWT; el kit aporta los datos de Gen 7, la presentación USUM y el reto. Va en el trozo
 * diferido del modo: el PWT no descarga nada del Árbol (ARBOL-BATALLA §2.1).
 */
export type ArbolKit = {
  source: ArbolGameData
  data: GameData
  challengeFor: (date: string) => ArbolChallenge
  /** Contrato del daily (oficial, repeticiones y directo): el reto con variante `arbol`. */
  toChallenge: (challenge: ArbolChallenge) => Challenge
  /** El reto del Árbol de un oficial guardado, o `null` si los datos ya no lo dan (se anula como en el PWT). */
  fromRecord: (record: DayRecord) => ArbolChallenge | null
  today: (header: { beta: boolean; onHome?: () => void }) => TodayKit<ArbolChallenge>
  /** Props del combate USUM de Gen 7. */
  battleProps: (challenge: ArbolChallenge) => Pick<BattleProps, 'data' | 'challenge' | 'topScreen' | 'usumScreens' | 'spriteBoxes' | 'generation' | 'musicOverride'>
  BattleFrame: (props: { children: ReactNode }) => ReactNode
  /** Título, escenario y equipo del Resultado (maqueta `docs/maquetas/arbol/resultado.png`). */
  resultArt: (challenge: ArbolChallenge, ended: EngineEnd) => { title: ReactNode; scene: ReactNode; lead: string; team: ReactNode }
  /** Rival, nombre e iconos de un día del Árbol en el historial (maqueta `docs/maquetas/arbol/historial-*.png`). */
  historyArt: (item: HistoryItem) => ArbolHistoryArt | null
  /** Jingle de victoria del Resultado (el de entrenador de Sol y Luna, que es el que suena en USUM). */
  victoryMusic: string
}
