import { addDays, dayIndex } from './date'
import { ARBOL_BETA_DATE, ARBOL_LAUNCH_DATE, DAILY_MODE_BLOCK_DAYS, DAILY_MODE_MAX_STREAK, DAILY_RANDOM_FROM, LAUNCH_DATE } from './launch'
import { Prng } from './prng'

export type DailyMode = 'pwt' | 'arbol'

/** Bloques semanales (16/12/2026) hasta `DAILY_RANDOM_FROM`. */
function weeklyMode(date: string): DailyMode {
  const offset = dayIndex(date, ARBOL_LAUNCH_DATE)
  return offset < 0 || Math.floor(offset / DAILY_MODE_BLOCK_DAYS) % 2 === 1 ? 'pwt' : 'arbol'
}

/** Modos sorteados desde `DAILY_RANDOM_FROM`, en orden; cada uno depende de los anteriores (tope de racha), así que se guardan. */
const drawn: DailyMode[] = []

/**
 * Único patrón del daily. Los índices cuentan sus días mediante esta misma función. Desde `DAILY_RANDOM_FROM`, cada día sale PWT o Árbol al
 * 50 % con la semilla de su fecha; tras `DAILY_MODE_MAX_STREAK` días seguidos del mismo modo, toca el otro.
 */
export function dailyModeFor(date: string): DailyMode {
  if (date < DAILY_RANDOM_FROM) return weeklyMode(date)
  const target = dayIndex(date, DAILY_RANDOM_FROM)
  while (drawn.length <= target) {
    const day = addDays(DAILY_RANDOM_FROM, drawn.length)
    const previous = Array.from({ length: DAILY_MODE_MAX_STREAK }, (_, k) => dailyModeFor(addDays(day, -1 - k)))
    const streak = previous.every((mode) => mode === previous[0])
    drawn.push(streak ? (previous[0] === 'pwt' ? 'arbol' : 'pwt') : new Prng(`modo-daily:${day}`).next() < 0.5 ? 'pwt' : 'arbol')
  }
  return drawn[target]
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
