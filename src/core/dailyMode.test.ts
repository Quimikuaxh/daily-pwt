import { describe, expect, it } from 'vitest'
import { addDays, dayIndex } from './date'
import { dailyModeFor, pwtDayIndex, arbolDayIndex, arbolBetaDayIndex } from './dailyMode'
import { getDailyChallenge } from './challenge'
import { rivalForDay } from './bag'
import { loadGameData } from '../data/gameData'
import { DAILY_MODE_MAX_STREAK, DAILY_RANDOM_FROM, LAUNCH_DATE, LAUNCH_OPENING } from './launch'

describe('rotación del daily', () => {
  // Bloques semanales hasta el 16/12/2026; desde el 17/12, sorteo diario (Jose, 16/12/2026: sustituye a los bloques de siete días).
  it.each([
    ['2026-12-15', 'pwt', 52, 0], ['2026-12-16', 'arbol', 53, 0],
  ])('%s: modo e índices independientes', (date, mode, pwt, arbol) => {
    expect(dailyModeFor(date)).toBe(mode)
    expect(pwtDayIndex(date)).toBe(pwt)
    expect(arbolDayIndex(date)).toBe(arbol)
  })
  const random = Array.from({ length: 7305 }, (_, i) => addDays(DAILY_RANDOM_FROM, i))
  it('desde el 17/12/2026 nunca hay más de 3 días seguidos del mismo modo (contando los anteriores)', () => {
    const modes = [addDays(DAILY_RANDOM_FROM, -3), addDays(DAILY_RANDOM_FROM, -2), addDays(DAILY_RANDOM_FROM, -1), ...random].map(dailyModeFor)
    let streak = 1
    for (let i = 1; i < modes.length; i++) {
      streak = modes[i] === modes[i - 1] ? streak + 1 : 1
      expect(streak, random[i - 3]).toBeLessThanOrEqual(DAILY_MODE_MAX_STREAK)
    }
  })
  it('sale cada modo más o menos la mitad de los días, también año a año', () => {
    for (let year = 0; year < 20; year++) {
      const share = random.slice(year * 365, year * 365 + 365).filter((date) => dailyModeFor(date) === 'pwt').length / 365
      expect(share).toBeGreaterThan(0.42)
      expect(share).toBeLessThan(0.58)
    }
  })
  it('los índices de cada modo cuentan solo sus días: entre los dos suman los días desde el lanzamiento', () => {
    for (const date of random.slice(0, 400)) {
      expect(pwtDayIndex(date) + arbolDayIndex(date)).toBe(dayIndex(date, LAUNCH_DATE))
      const next = addDays(date, 1)
      const mode = dailyModeFor(date)
      expect(pwtDayIndex(next) - pwtDayIndex(date)).toBe(mode === 'pwt' ? 1 : 0)
      expect(arbolDayIndex(next) - arbolDayIndex(date)).toBe(mode === 'arbol' ? 1 : 0)
    }
  })
  it('conserva todos los índices del primer ciclo', () => {
    for (let i = 0; i < 53; i++) {
      const date = addDays(LAUNCH_DATE, i)
      expect(dailyModeFor(date)).toBe('pwt')
      expect(pwtDayIndex(date)).toBe(i)
    }
  })
  it('el primer PWT tras el 16/12 recupera el rival que habría tocado el 16/12', () => {
    const data = loadGameData()
    const traits = Object.fromEntries(data.trainers.map(t => [t.id, { champion: t.category === 'champion', region: t.region }]))
    const firstPwt = random.find((date) => dailyModeFor(date) === 'pwt')!
    expect(getDailyChallenge(firstPwt, data).trainer.id).toBe(rivalForDay(dayIndex('2026-12-16', LAUNCH_DATE), data.rosterSchedule, LAUNCH_OPENING, traits))
    expect(getDailyChallenge(firstPwt, data).number).toBe(dayIndex(firstPwt, LAUNCH_DATE) + 1)
  })
  it('la beta avanza desde el 30/11 sin consumir la bolsa pública', () => {
    expect(arbolBetaDayIndex('2026-11-30')).toBe(0)
    expect(arbolBetaDayIndex('2026-12-02')).toBe(2)
    expect(arbolDayIndex('2026-12-02')).toBe(0)
  })
})
