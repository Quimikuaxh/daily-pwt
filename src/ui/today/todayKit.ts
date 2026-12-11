import type { ComponentType, ReactNode } from 'react'
import type { GameData, ResolvedSet } from '../../core/types'
import type { DayWins } from './RivalSection'

/** Lo mínimo de un reto que necesita Hoy; el del PWT y el del Árbol lo cumplen. */
export type TodayChallenge = { date: string; playerTeam: ResolvedSet[] }

/**
 * Piezas de presentación de un modo del daily (Jose, 11/12/2026: el Árbol y el PWT con exactamente las mismas funciones). Hoy, sus botones,
 * avisos, «Victorias de jugadores», cabecera y pie son comunes; cada modo pone su rival, sus tarjetas y lo que descarga.
 */
export type TodayKit<C extends TodayChallenge> = {
  RivalSection: ComponentType<{ challenge: C; data: GameData; dayWins?: DayWins }>
  PlayerCard: ComponentType<{ set: ResolvedSet; data: GameData; isLead: boolean; onChooseLead: () => void }>
  /** Precarga y copia sin conexión del reto (DEC-123). */
  useAssets: (challenge: C, data: GameData) => void
  playerGridClass: string
  /** Marco de la página (proveedores y clase del tema). */
  Frame: ComponentType<{ children: ReactNode }>
  header?: { title: string; theme: 'arbol'; beta?: string; onHome?: () => void; homeLabel?: string }
}
