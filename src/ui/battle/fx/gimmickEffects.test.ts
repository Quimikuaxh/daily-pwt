import { Dex } from '@pkmn/dex'
import { describe, expect, it } from 'vitest'
import trainers from '../../../../data/arbol/trainers.json'
import playerSets from '../../../../data/arbol/player-sets.json'
import { Prng } from '../../../core/prng'
import { effectFor, type Effect, type Point } from './effects'
import { fxColorsFor } from './fxColors'
import { GIMMICK_EFFECTS, Z_EFFECTS } from './gimmickEffects'
import { gimmickFxCue, gimmickFxDuration, MEGA_FX_ID, Z_MOVE_TYPES, Z_POWER_FX_ID } from './gimmickFx'

function frame(effect: Effect, t: number, reverse = false) {
  const dots: { x: number; y: number; size: number; color: string }[] = []
  const rng = new Prng('gen7-fx')
  const player: Point = { x: 62, y: 110 }
  const rival: Point = { x: 186, y: 78 }
  effect.draw({ dot: (x, y, size, color) => dots.push({ x, y, size, color }) }, t, {
    user: reverse ? rival : player, target: reverse ? player : rival,
    type: 'Normal', ...fxColorsFor('Normal'), width: 256, height: 192, random: () => rng.next(),
  })
  return dots
}

const effects = Object.entries({ ...GIMMICK_EFFECTS, ...Z_EFFECTS })
describe('megaevolución y Poder Z (DEC-115)', () => {
  it.each(effects)('%s: pinta, respeta el lienzo desde ambos bandos y acaba sin partículas ni temblor', (id, effect) => {
    expect(effectFor(id, 'foe')).toBe(effect)
    expect(effect.duration).toBe(gimmickFxDuration(id))
    expect(effect.duration).toBeLessThanOrEqual(2400)
    for (const reverse of [false, true]) {
      expect(frame(effect, 0.5, reverse).length).toBeGreaterThan(0)
      for (let i = 0; i <= 20; i++) {
        for (const dot of frame(effect, i / 20, reverse)) {
          expect(Number.isInteger(dot.x) && Number.isInteger(dot.y)).toBe(true)
          expect(dot.size).toBeGreaterThanOrEqual(1)
          expect(dot.size).toBeLessThanOrEqual(7)
          expect(dot.x).toBeGreaterThanOrEqual(0)
          expect(dot.x + dot.size).toBeLessThanOrEqual(256)
          expect(dot.y).toBeGreaterThanOrEqual(0)
          expect(dot.y + dot.size).toBeLessThanOrEqual(192)
        }
      }
    }
    expect(frame(effect, 1)).toEqual([])
    expect(effect.shake?.(1) ?? null).toBeNull()
  })

  it.each(effects)('%s: mismo fotograma con la misma semilla', (_, effect) => {
    expect(frame(effect, 0.42)).toEqual(frame(effect, 0.42))
  })

  it('los 21 cristales de ambos pools resuelven a ataques Z animados del dex de Gen 7', () => {
    const dex = Dex.mod('gen7')
    const items = new Set([...trainers.trainers.flatMap(trainer => trainer.pool), ...playerSets.sets].map(set => set.item).filter(id => id.endsWith('iumz')))
    expect(items.size).toBe(21)
    const supported = new Set<string>()
    for (const id of items) {
      const item = dex.items.get(id)
      expect(item.exists, id).toBe(true)
      const moves = typeof item.zMove === 'string' ? [dex.moves.get(item.zMove)] : dex.moves.all().filter(move => move.isZ && move.type === item.zMoveType && move.basePower === 1)
      expect(moves.length, id).toBeGreaterThan(0)
      for (const move of moves) {
        expect(move.exists, id).toBe(true)
        expect(Z_EFFECTS[move.id], `${id}: ${move.id}`).toBeDefined()
        expect(Z_MOVE_TYPES[move.id]).toBe(move.type)
        supported.add(move.id)
      }
    }
    expect([...supported].sort()).toEqual(Object.keys(Z_EFFECTS).sort())
  })

  it('cada Z tiene una composición distinta, incluso los exclusivos del mismo tipo', () => {
    const signatures = Object.values(Z_EFFECTS).map(effect => JSON.stringify(frame(effect, 0.5)))
    expect(new Set(signatures).size).toBe(21)
    expect(fxColorsFor('Fairy')).not.toEqual(fxColorsFor('Normal'))
  })

  it.each([
    ['|-mega|p1a: Charizard|Charizard|Charizardite X', MEGA_FX_ID, 'player'],
    ['|-mega|p2a: Gardevoir|Gardevoir|Gardevoirite', MEGA_FX_ID, 'rival'],
    ['|-zpower|p1a: Decidueye', Z_POWER_FX_ID, 'player'],
    ['|-zpower|p2a: Kommo-o', Z_POWER_FX_ID, 'rival'],
  ])('%s dispara un efecto sobre el propio usuario', (line, moveId, user) => {
    const cue = gimmickFxCue(line)
    expect(cue).toEqual({ moveId, user, target: user })
    expect(effectFor(cue!.moveId, 'foe')).toBe(GIMMICK_EFFECTS[moveId])
  })

  it('ignora líneas ajenas y actores no válidos', () => {
    for (const line of ['|move|p1a: X|Splash|p1a: X', '|-zpower|p3a: X', '|-mega||Charizard', '|turn|2']) expect(gimmickFxCue(line)).toBeNull()
  })
})
