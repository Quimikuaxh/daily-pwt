import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useSwitchCount } from './useSwitchCount'

// UT-277 (Jose, 23/12/2026): los paneles laterales vuelven al activo en cada cambio de cualquiera de los dos bandos.
describe('useSwitchCount (UT-277)', () => {
  it('cuenta cada cambio del jugador o del rival, también al volver a uno que ya estuvo', () => {
    const { result, rerender } = renderHook(({ player, rival }) => useSwitchCount(player, rival), { initialProps: { player: 1 as number | null, rival: 1 as number | null } })
    expect(result.current).toBe(0)
    rerender({ player: 1, rival: 1 })
    expect(result.current).toBe(0)
    rerender({ player: 1, rival: 3 })
    expect(result.current).toBe(1)
    rerender({ player: 2, rival: 3 })
    expect(result.current).toBe(2)
    rerender({ player: 1, rival: 3 })
    expect(result.current).toBe(3)
    rerender({ player: null, rival: 3 })
    expect(result.current).toBe(4)
  })
})
