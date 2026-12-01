import { describe, expect, it } from 'vitest'
import { importScript } from '../../src/test-utils/paths'
const { ballAngle, ballTrack, BALL_SURFACE_GLSL } = await importScript('scripts/lib/ball-render.mjs')
const { manifestJobs } = await importScript('scripts/lib/model-render.mjs')

describe('pistas offline de la Poké Ball', () => {
  const spin = { kind: 'rotation', axis: [1, 0, 1], turns: 1, duration: .32 }
  const open = { kind: 'opening', axis: [1, 0, 0], bone: 'UpperParts', angle: -100, duration: .3 }
  it('gira una vuelta y abre sobre la bisagra con extremos suaves y sin extrapolar', () => {
    expect(ballAngle(spin, 0)).toBe(0)
    expect(ballAngle(spin, .16)).toBeCloseTo(Math.PI)
    expect(ballAngle(spin, .32)).toBeCloseTo(2 * Math.PI)
    expect(ballAngle(open, .15)).toBeCloseTo(-50 * Math.PI / 180)
    expect(ballAngle(open, 3)).toBeCloseTo(-100 * Math.PI / 180)
    expect(ballAngle(open, -1)).toBe(0)
  })
  it('rechaza pistas inválidas y limita su uso a objetos del manifiesto', () => {
    for (const track of [{ ...spin, axis: [0, 0, 0] }, { ...open, bone: 'Waist' }, { ...spin, duration: 0 }]) {
      expect(() => ballTrack(track)).toThrow()
    }
    const model = { id: 'bola', kind: 'object', status: 'ok', sides: ['front'], file: 'bola.gltf', track: spin }
    expect(manifestJobs({ version: 1, models: [model] })[0].track).toEqual(spin)
    expect(() => manifestJobs({ version: 1, models: [{ ...model, kind: 'pokemon' }] })).toThrow(/solo para objetos/)
    expect(() => manifestJobs({ version: 1, models: [{ ...model, kind: 'trainer' }] })).toThrow(/solo para objetos/)
    expect(BALL_SURFACE_GLSL).toContain('gfTex0.rgb')
  })
})
