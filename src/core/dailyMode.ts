import { addDays, dayIndex } from './date'
import { ARBOL_BETA_DATE, ARBOL_LAUNCH_DATE, DAILY_MODE_BLOCK_DAYS, LAUNCH_DATE } from './launch'

export type DailyMode = 'pwt' | 'arbol'

/** Único patrón del daily. Los índices cuentan sus días mediante esta misma función. */
export function dailyModeFor(date: string): DailyMode {
  const offset = dayIndex(date, ARBOL_LAUNCH_DATE)
  return offset < 0 || Math.floor(offset / DAILY_MODE_BLOCK_DAYS) % 2 === 1 ? 'pwt' : 'arbol'
}

function modeDayIndex(date: string, mode: DailyMode): number {
  let count = mode === 'pwt' ? Math.max(0, dayIndex(date < ARBOL_LAUNCH_DATE ? date : ARBOL_LAUNCH_DATE, LAUNCH_DATE)) : 0
  for (let cursor = ARBOL_LAUNCH_DATE; cursor < date; cursor = addDays(cursor, 1)) {
    if (dailyModeFor(cursor) === mode) count++
  }
  return count
}

/** Posición de la siguiente extracción, sin avanzar durante los días del otro modo. */
export const pwtDayIndex = (date: string): number => modeDayIndex(date, 'pwt')
export const arbolDayIndex = (date: string): number => modeDayIndex(date, 'arbol')
export const arbolBetaDayIndex = (date: string): number => Math.max(0, dayIndex(date, ARBOL_BETA_DATE))
