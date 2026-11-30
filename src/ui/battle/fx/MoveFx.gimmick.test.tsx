import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MoveFx } from './MoveFx'
import { effectFor } from './effects'
import { gimmickFxCue, MEGA_FX_ID, Z_POWER_FX_ID } from './gimmickFx'

const points = { player: { x: 62, y: 110 }, rival: { x: 186, y: 78 } }
beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: vi.fn(), clearRect: vi.fn() } as unknown as CanvasRenderingContext2D)
})
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers() })

describe('reproducción en el lienzo de mega y Z', () => {
  it.each([
    ['|-mega|p1a: Charizard|Charizard|Charizardite X', MEGA_FX_ID],
    ['|-zpower|p2a: Decidueye', Z_POWER_FX_ID],
  ])('%s reproduce el efecto del protocolo sobre el usuario y limpia al terminar', (line, id) => {
    const effect = effectFor(id, 'foe')
    const draw = vi.spyOn(effect, 'draw')
    const cue = gimmickFxCue(line)!
    const fieldRef = { current: null }
    const { container } = render(<MoveFx event={{ key: 1, ...cue }} type={null} points={points} speed={1} fieldRef={fieldRef} />)
    act(() => { vi.advanceTimersByTime(effect.duration / 2) })
    expect(container.querySelector('canvas')?.dataset.move).toBe(id)
    expect(draw).toHaveBeenCalled()
    expect(draw.mock.lastCall?.[2].target).toEqual(points[cue.user])
    expect(draw.mock.lastCall?.[2].user).toEqual(points[cue.user])
    act(() => { vi.advanceTimersByTime(effect.duration) })
    expect(draw.mock.lastCall?.[1]).toBe(1)
  })

  it('Z-Recover usa el efecto de Recuperación después del aura, sin convertirlo en un ataque Z', () => {
    const effect = effectFor('recover', 'heal')
    const draw = vi.spyOn(effect, 'draw')
    render(<MoveFx event={{ key: 2, moveId: 'zrecover', user: 'player', target: null }} type="Normal" points={points} speed={1} fieldRef={{ current: null }} />)
    act(() => { vi.advanceTimersByTime(500) })
    expect(draw).toHaveBeenCalled()
    expect(draw.mock.lastCall?.[2].target).toEqual(points.player)
  })
})
