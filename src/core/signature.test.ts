import { describe, expect, it } from 'vitest'
import { challengeFor } from './challenge'
import { SIGNATURE_LAST_FROM } from './launch'
import { loadGameData } from '../data/gameData'
import { addDays, range } from '../test-utils/dates'

// DEC-132 (Jose, 16/12/2026): el Pokémon insignia del rival no abre el combate y va el último.
const data = loadGameData()
const withSignature = data.trainers.filter((trainer) => trainer.alwaysLeadsWith)
const species = (date: string, trainerId: string) => challengeFor({ date, trainerId }, data).rivalTeam.map((set) => set.species)

describe('Pokémon insignia en último lugar (PWT)', () => {
  it('51 de los 53 entrenadores tienen insignia; Rojo y Azul, no', () => {
    expect(withSignature).toHaveLength(51)
    expect(data.trainers.filter((trainer) => !trainer.alwaysLeadsWith).map((trainer) => trainer.id).sort()).toEqual(['azul', 'rojo'])
  })

  it('desde la fecha cierra el equipo y abre otro; el día anterior sigue abriendo', () => {
    for (const { id, alwaysLeadsWith } of withSignature) {
      const after = species(SIGNATURE_LAST_FROM, id)
      expect(after, id).toHaveLength(6)
      expect(after[5], id).toBe(alwaysLeadsWith)
      expect(after.slice(0, 5), id).not.toContain(alwaysLeadsWith)
      expect(species(addDays(SIGNATURE_LAST_FROM, -1), id)[0], id).toBe(alwaysLeadsWith)
    }
  })

  it('el que abre varía entre días', () => {
    expect(new Set(range(20).map((i) => species(addDays(SIGNATURE_LAST_FROM, i), 'misty')[0])).size).toBeGreaterThan(2)
  })
})
