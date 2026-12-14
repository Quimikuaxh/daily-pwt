import { describe, expect, it } from 'vitest'
import type { HistoryItem } from '../../cloud/api'
import { getArbolChallenge } from '../../core/arbol/challenge'
import { loadArbolData } from '../../data/arbolData'
import iconIndex from '../../generated/arbol/icon-index.json'
import { BUST, arbolHistoryArt } from './arbolHistoryArt'
import { arbolPresentationData } from './arbolModel'

// Historial con días del Árbol (Jose, 14/12/2026; maqueta docs/maquetas/arbol/historial-*.png): rival, nombre e iconos del reto de ese día.
const source = loadArbolData()
const data = arbolPresentationData(source)
const item = (date: string, trainerId: string): HistoryItem => ({ mode: 'arbol', date, challengeNumber: 54, trainerId, variantId: 'arbol', status: 'won', turns: 20, survivors: 3, playerFainted: null, sharedId: null })

describe('arbolHistoryArt', () => {
  it('da el nombre en español, el busto de su ilustración del VS y los iconos de Gen 7 del equipo de ese día', () => {
    for (const date of ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']) {
      const challenge = getArbolChallenge(date, source)
      const art = arbolHistoryArt(item(date, challenge.trainer.id), source, data)
      expect(art).toMatchObject({ kind: 'arbol', name: challenge.trainer.nameEs, vs: expect.stringMatching(new RegExp(`ui/usum/vs/${challenge.trainer.id}\\.png$`)) })
      expect(art?.icons).toHaveLength(challenge.playerTeam.length)
      // Ningún icono cae en el hueco vacío de la hoja: todas las especies (también las formas, p. ej. Rotom Lavado) tienen el suyo.
      expect(art?.icons.every((position) => position > 0)).toBe(true)
    }
  })

  it('las formas usan su icono (Rotom Lavado el 17/12, no el de Rotom)', () => {
    const challenge = getArbolChallenge('2026-12-17', source)
    const art = arbolHistoryArt(item('2026-12-17', challenge.trainer.id), source, data)
    const index = challenge.playerTeam.findIndex((member) => member.species === 'rotomwash')
    expect(index).toBeGreaterThanOrEqual(0)
    expect(art?.icons[index]).toBe((iconIndex as Record<string, number>)['rotom-wash'])
  })

  it('cada rival tiene su encuadre del busto', () => {
    expect(Object.keys(BUST).sort()).toEqual(source.trainers.map((trainer) => trainer.id).sort())
  })

  it('si los datos ya no dan ese reto (otro rival), sin dibujos', () => {
    expect(arbolHistoryArt(item('2026-12-16', 'otro'), source, data)).toBeNull()
  })
})

