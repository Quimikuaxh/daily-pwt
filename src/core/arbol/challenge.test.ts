import { dailyModeFor } from '../dailyMode'
import { describe, expect, it } from 'vitest'
import { join } from 'node:path'
import { Dex } from '@pkmn/dex'
import { Generations } from '@pkmn/data'
import { arbolChallengeFor, arbolItemKind, getArbolChallenge } from './challenge'
import { loadArbolData } from '../../data/arbolData'
import { ARBOL_LAUNCH_DATE, ARBOL_RETIRED_FROM, ARBOL_UNTRAINED_FROM, LAUNCH_DATE, SIGNATURE_LAST_FROM } from '../launch'
import { dayIndex } from '../date'
import { addDays, range } from '../../test-utils/dates'
import rules from './arbol-rules.json'

// K2 (docs/ARBOL-BATALLA.md §1 y §2.1): reto del Daily Battle Tree con los datos reales del modo.
const data = loadArbolData()
const gen7 = new Generations(Dex).get(7)
const base = (id: string) => data.dex.species[id]?.baseSpecies ?? id
const ZERO_EVS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
const days = (n: number) => range(n).map((i) => addDays(ARBOL_LAUNCH_DATE, i))
const arbolDates = days(200).filter(date => dailyModeFor(date) === 'arbol')
const challenges = arbolDates.slice(0, 58).map((date) => getArbolChallenge(date, data))

describe('reto del Daily Battle Tree', () => {
  it('Rojo y Azul solo sacan sus sets del combate 50 (super) o completaciones, nunca los del 20', () => {
    const key = (set: { species: string; item?: string; moves: readonly string[] }) => `${set.species}|${set.item}|${[...set.moves].sort().join(',')}`
    for (const id of ['rojo', 'azul']) {
      const pool = data.trainers.find((t) => t.id === id)!.pool
      const allowed = new Set(pool.filter((set) => set.poolTier !== 'normal').map(key))
      const onlyNormal = new Set(pool.filter((set) => set.poolTier === 'normal').map(key).filter((k) => !allowed.has(k)))
      expect(onlyNormal.size).toBeGreaterThan(0)
      for (const date of days(60)) {
        const team = arbolChallengeFor(date, id, data).rivalTeam
        expect(team).toHaveLength(6)
        for (const set of team) expect(allowed.has(key(set)), `${id} ${date} ${key(set)}`).toBe(true)
      }
    }
  })

  it('es determinista y depende de la fecha', () => {
    expect(getArbolChallenge(ARBOL_LAUNCH_DATE, data)).toEqual(getArbolChallenge(ARBOL_LAUNCH_DATE, data))
    expect(challenges[0].number).toBe(54)
    // Rotación diaria aleatoria desde el 17/12/2026 (Jose, 16/12/2026): el número es el del día, con o sin Árbol entre medias.
    expect(challenges[41].number).toBe(dayIndex(challenges[41].date, LAUNCH_DATE) + 1)
  })

  it('el primer ciclo saca a los 14 rivales originales (con Lulú en el día de Sina) y, desde el segundo, los 22 (DEC-131, DEC-135, DEC-137)', () => {
    const ids = challenges.map((c) => c.trainer.id)
    const active = (list: string[]) => new Set(list.filter((id) => id !== 'sina'))
    expect(new Set(ids.slice(0, 14))).toEqual(active(rules.legacyTrainerIds))
    for (const start of [14, 36]) expect(new Set(ids.slice(start, start + 22))).toEqual(active(rules.trainerIds))
    // Los nueve nuevos entran el 20/01/2027, el día 14 del Árbol.
    expect(arbolDates[rules.rosterExpansionDay]).toBe('2027-01-20')
  })

  it('Sina no combate desde ARBOL_RETIRED_FROM y su día lo ocupa Lulú, sin mover los demás del ciclo (DEC-135)', () => {
    const calendar = challenges.slice(0, 14).map((c) => [c.date, c.trainer.id])
    expect(calendar).toEqual([
      ['2026-12-16', 'lulu'], ['2026-12-20', 'cintia'], ['2026-12-21', 'guzman'], ['2026-12-22', 'azul'], ['2026-12-26', 'kukui'],
      ['2026-12-30', 'dexio'], ['2027-01-01', 'lulu'], ['2027-01-02', 'destra'], ['2027-01-06', 'aza'], ['2027-01-08', 'kiawe'],
      ['2027-01-09', 'rojo'], ['2027-01-10', 'acromo'], ['2027-01-14', 'blasco'], ['2027-01-16', 'francine'],
    ])
    expect(calendar.filter(([date]) => date >= ARBOL_RETIRED_FROM)[0]).toEqual(['2027-01-01', 'lulu'])
    for (const date of arbolDates) expect(getArbolChallenge(date, data).trainer.id, date).not.toBe('sina')
  })

  it('no salen dos Leyendas seguidas', () => {
    const order = challenges.map((c) => c.trainer.category)
    order.forEach((category, i) => { if (category === 'legend') expect(order[i + 1]).not.toBe('legend') })
  })

  it.each(rules.trainerIds)('equipo rival de %s: seis especies distintas de su pool, con sus IV y, hasta ARBOL_UNTRAINED_FROM, sus EV y naturaleza', (trainerId) => {
    const trainer = data.trainers.find((t) => t.id === trainerId)!
    for (const date of days(5)) {
      const challenge = arbolChallengeFor(date, trainerId, data)
      expect(challenge.rivalTeam).toHaveLength(6)
      expect(new Set(challenge.rivalTeam.map((set) => base(set.species))).size).toBe(6)
      challenge.rivalSetIds.forEach((id, i) => {
        const source = trainer.pool.find((set) => set.id === id)!
        const resolved = challenge.rivalTeam[i]
        expect(resolved.species).toBe(source.species)
        // DEC-133: desde ARBOL_UNTRAINED_FROM, sin entrenamiento, como el PWT.
        const trained = date < ARBOL_UNTRAINED_FROM
        expect(resolved.evs).toEqual(trained ? source.evs : ZERO_EVS)
        expect(resolved.nature).toBe(trained ? source.nature : 'Serious')
        expect(source.abilities).toContain(resolved.ability)
        expect(Object.values(resolved.ivs)).toEqual(Array(6).fill(trainer.category === 'legend' ? 30 : 25))
      })
    }
  })

  it('las especies añadidas pueden salir (Pikachu de Rojo, que solo tiene seis)', () => {
    const rojo = arbolChallengeFor(ARBOL_LAUNCH_DATE, 'rojo', data)
    expect(rojo.rivalTeam.map((set) => set.species)).toContain('pikachu')
  })

  it('equipo del jugador: reglas del PWT, entrenamiento del set hasta ARBOL_UNTRAINED_FROM y como mucho una megapiedra y un cristal Z', () => {
    const playerById = new Map(data.playerSets.map((set) => [set.id, set]))
    for (const challenge of challenges) {
      const team = challenge.playerTeam
      expect(team).toHaveLength(6)
      expect(new Set(team.map((set) => base(set.species))).size).toBe(6)
      expect(new Set(team.map((set) => set.item)).size).toBe(6)
      expect(team.filter((set) => arbolItemKind(set.item) === 'megaStone').length).toBeLessThanOrEqual(1)
      expect(team.filter((set) => arbolItemKind(set.item) === 'zCrystal').length).toBeLessThanOrEqual(1)
      const trained = challenge.date < ARBOL_UNTRAINED_FROM
      for (const member of team) {
        if (!trained) {
          expect(member.evs).toEqual(ZERO_EVS)
          expect(member.nature).toBe('Serious')
        }
        expect(data.dex.species[member.species].nfe).toBe(false)
        expect(rules.forbiddenSpecies).not.toContain(base(member.species))
        expect(member.ivs).toEqual(challenge.rivalTeam[0].ivs)
        // Puede haber dos sets iguales salvo en los EV: vale cualquiera que coincida en todo.
        const source = [...playerById.values()].find((set) => set.species === member.species && set.item === member.item && set.moves.join() === member.moves.join()
          && (!trained || (set.nature === member.nature && JSON.stringify(set.evs) === JSON.stringify(member.evs))) && set.abilities.includes(member.ability))!
        expect(source).toBeDefined()
        expect(source.tags).not.toContain('quality:no-synergy')
        expect(source.tags).not.toContain(`source:tree-${challenge.trainer.id}`)
        expect(member.nameEs).toBe(data.names.species[member.species])
      }
    }
  })

  it('casi nunca relaja reglas (y nunca la de especie, objeto o tipos)', () => {
    const relaxed = challenges.filter((c) => c.meta.relaxedRules.length > 0)
    expect(relaxed.length).toBeLessThanOrEqual(2)
  })
})

describe('clase de objeto del Árbol', () => {
  it('reconoce exactamente las megapiedras y los cristales Z de Gen 7', () => {
    for (const item of gen7.items) {
      const expected = item.megaStone ? 'megaStone' : item.zMove ? 'zCrystal' : null
      expect(arbolItemKind(item.id), item.id).toBe(expected)
    }
  })
})

describe('snapshot del Daily Battle Tree', () => {
  it('coincide con la referencia revisada', async () => {
    const reference = Object.fromEntries(days(14).map((date) => [date, getArbolChallenge(date, data)]))
    await expect(JSON.stringify(reference, null, 2)).toMatchFileSnapshot(join(import.meta.dirname, '..', '__snapshots__', 'arbol.reference.json'))
  })
})

describe('Pokémon insignia en último lugar (DEC-132)', () => {
  const from = days(60).filter((date) => date >= SIGNATURE_LAST_FROM)

  it.each(Object.entries(rules.signatures))('%s: %s está en su pool y, si sale, va el último', (trainerId, signature) => {
    expect(data.trainers.find((t) => t.id === trainerId)!.pool.some((set) => set.species === signature)).toBe(true)
    const teams = from.map((date) => arbolChallengeFor(date, trainerId, data).rivalTeam.map((set) => set.species))
    const withSignature = teams.filter((team) => team.includes(signature))
    expect(withSignature.length).toBeGreaterThan(0)
    for (const team of withSignature) expect(team[5]).toBe(signature)
  })

  it.each(Object.entries(rules.allowedForbidden))('%s cierra siempre con su legendario (%s)', (trainerId, legends) => {
    for (const date of from) expect(legends).toContain(arbolChallengeFor(date, trainerId, data).rivalTeam[5].species)
  })

  it('Rojo y Azul no tienen insignia, y antes de la fecha el orden no cambia', () => {
    expect(rules.signatures).not.toHaveProperty('rojo')
    expect(rules.signatures).not.toHaveProperty('azul')
    const before = days(2).map((date) => arbolChallengeFor(date, 'cintia', data).rivalTeam.map((set) => set.species))
    expect(before[1]).toEqual(['milotic', 'roserade', 'lucario', 'spiritomb', 'garchomp', 'togekiss'])
  })
})
