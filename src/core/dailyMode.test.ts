import { describe, expect, it } from 'vitest'
import { addDays, dayIndex } from './date'
import { dailyModeFor, pwtDayIndex, arbolDayIndex, arbolBetaDayIndex } from './dailyMode'
import { getDailyChallenge } from './challenge'
import { rivalForDay } from './bag'
import { loadGameData } from '../data/gameData'
import { LAUNCH_DATE, LAUNCH_OPENING } from './launch'

describe('rotación del daily', () => {
  it.each([
    ['2026-12-15', 'pwt', 52, 0], ['2026-12-16', 'arbol', 53, 0],
    ['2026-12-22', 'arbol', 53, 6], ['2026-12-23', 'pwt', 53, 7],
    ['2026-12-29', 'pwt', 59, 7], ['2026-12-30', 'arbol', 60, 7],
    ['2027-01-05', 'arbol', 60, 13], ['2027-01-06', 'pwt', 60, 14],
  ])('%s: modo e índices independientes', (date, mode, pwt, arbol) => {
    expect(dailyModeFor(date)).toBe(mode)
    expect(pwtDayIndex(date)).toBe(pwt)
    expect(arbolDayIndex(date)).toBe(arbol)
  })
  it('conserva todos los índices del primer ciclo', () => {
    for (let i = 0; i < 53; i++) {
      const date = addDays(LAUNCH_DATE, i)
      expect(dailyModeFor(date)).toBe('pwt')
      expect(pwtDayIndex(date)).toBe(i)
    }
  })
  it('el 23/12 recupera el rival que habría tocado el 16/12', () => {
    const data = loadGameData()
    const traits = Object.fromEntries(data.trainers.map(t => [t.id, { champion: t.category === 'champion', region: t.region }]))
    expect(getDailyChallenge('2026-12-23', data).trainer.id).toBe(rivalForDay(dayIndex('2026-12-16', LAUNCH_DATE), data.rosterSchedule, LAUNCH_OPENING, traits))
    expect(getDailyChallenge('2026-12-23', data).number).toBe(61)
  })
  it('la beta avanza desde el 30/11 sin consumir la bolsa pública', () => {
    expect(arbolBetaDayIndex('2026-11-30')).toBe(0)
    expect(arbolBetaDayIndex('2026-12-02')).toBe(2)
    expect(arbolDayIndex('2026-12-02')).toBe(0)
  })
})
