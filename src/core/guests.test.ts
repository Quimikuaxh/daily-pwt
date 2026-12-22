import { describe, expect, it } from 'vitest'
import { getDailyChallenge } from './challenge'
import { dailyModeFor, pwtDayIndex } from './dailyMode'
import { LAUNCH_DATE, PWT_FIXED_DAYS } from './launch'
import { newTowerRun, towerTrainerTotal } from './battle-tower/tower'
import { loadGameData } from '../data/gameData'
import { addDays, range } from '../test-utils/dates'

// DEC-136 (Jose, 22/12/2026): Iris entra en el PWT como invitada; debuta en el día de Lance y en la bolsa desde el siguiente ciclo.
const data = loadGameData()
const before = { ...data, rosterSchedule: data.rosterSchedule.slice(0, 1), trainers: data.trainers.filter((trainer) => !trainer.guest) }
const pwtDays = range(360).map((i) => addDays(LAUNCH_DATE, i)).filter((date) => dailyModeFor(date) === 'pwt')

describe('invitados del PWT (Iris)', () => {
  it('ocupa el 04/01/2027 y ningún otro reto cambia hasta el siguiente ciclo', () => {
    expect(PWT_FIXED_DAYS).toEqual({ '2027-01-04': 'iris' })
    expect(getDailyChallenge('2027-01-04', before).trainer.id).toBe('lance')
    const iris = getDailyChallenge('2027-01-04', data)
    expect(iris.trainer).toMatchObject({ id: 'iris', nameEs: 'Iris', gender: 'F', category: 'champion', region: 'unova' })
    expect(iris.rivalTeam.map((set) => set.species).sort()).toEqual(['aggron', 'archeops', 'druddigon', 'haxorus', 'hydreigon', 'lapras'])
    expect(iris.rivalTeam[5].species).toBe('haxorus')
    expect(iris.playerTeam).toHaveLength(6)
    const cycle = pwtDays.filter((date) => pwtDayIndex(date) < data.rosterSchedule[1].fromDayIndex && date !== '2027-01-04')
    expect(cycle).toHaveLength(105)
    for (const date of cycle) expect(getDailyChallenge(date, data), date).toEqual(getDailyChallenge(date, before))
  })

  it('desde el 08/04/2027 la bolsa la incluye una vez por ciclo de 54', () => {
    const next = pwtDays.filter((date) => pwtDayIndex(date) >= 106).slice(0, 54)
    expect(next[0]).toBe('2027-04-08')
    const ids = next.map((date) => getDailyChallenge(date, data).trainer.id)
    expect(new Set(ids)).toEqual(new Set(data.trainers.map((trainer) => trainer.id)))
  })

  it('no está en la Torre ni aporta sets al jugador', () => {
    expect(towerTrainerTotal(data)).toBe(53)
    for (const seed of ['a', 'b', 'c']) expect(newTowerRun(seed, data)).toEqual(newTowerRun(seed, before))
    expect(data.playerSets.some((set) => set.tags?.includes('source:iris'))).toBe(false)
  })
})
