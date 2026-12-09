import { describe, expect, it } from 'vitest'
import { getDailyChallenge } from './challenge'
import { getArbolChallenge } from './arbol/challenge'
import { newTowerRun } from './battle-tower/tower'
import { loadGameData } from '../data/gameData'
import { loadArbolData } from '../data/arbolData'
import { ATTACKLESS_FROM, hasAttack } from './launch'
import { addDays, range } from '../test-utils/dates'

const data = loadGameData()
const arbol = loadArbolData()

// UT-271 · DEC-125: desde `ATTACKLESS_FROM` ningún equipo del jugador lleva sets sin ningún ataque (PWT, Árbol y Torre).
describe('UT-271 sin sets sin ataque', () => {
  it('hasAttack: basta un movimiento que no sea de estado', () => {
    expect(hasAttack({ moves: ['toxic', 'recover', 'soak', 'block'] }, data.dex.moves)).toBe(false)
    expect(hasAttack({ moves: ['toxic', 'recover', 'scald', 'block'] }, data.dex.moves)).toBe(true)
  })

  it('las bolsas tienen sets así, que antes podían salir', () => {
    expect(data.playerSets.some((set) => !set.tags?.includes('quality:no-synergy') && !hasAttack(set, data.dex.moves))).toBe(true)
    expect(arbol.playerSets.some((set) => !set.tags?.includes('quality:no-synergy') && !hasAttack(set, arbol.dex.moves))).toBe(true)
  })

  it('el daily del PWT y el del Árbol, desde ese día, siempre con algún ataque en cada set', () => {
    for (const date of range(60).map((i) => addDays(ATTACKLESS_FROM, i))) {
      for (const member of getDailyChallenge(date, data).playerTeam) expect(hasAttack(member, data.dex.moves), `${date} ${member.species}`).toBe(true)
      for (const member of getArbolChallenge(date, arbol).playerTeam) expect(hasAttack(member, arbol.dex.moves), `${date} ${member.species}`).toBe(true)
    }
  })

  it('la Torre, en cualquier racha nueva', () => {
    for (const seed of range(40).map((i) => `torre-${i}`)) {
      for (const member of newTowerRun(seed, data).team) expect(hasAttack(member, data.dex.moves), `${seed} ${member.species}`).toBe(true)
    }
  })
})
