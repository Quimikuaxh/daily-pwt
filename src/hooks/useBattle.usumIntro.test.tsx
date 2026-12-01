import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BattleClient, ClientMessage } from '../battle/client'
import { makeGameData } from '../test-utils/fixtures'
import { attackers } from '../test-utils/teams'
import { mkView } from '../test-utils/view'
import { settle } from '../test-utils/ui'
import { USUM_INTRO_DURATIONS } from '../ui/battle/usum/usumIntroTimings'
import { useBattle } from './useBattle'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('revelación USUM sin desplazamiento del entrenador', () => {
  it.each([1, 2, 4] as const)('conserva las fases y sus duraciones a x%i, también sin animaciones', async speed => {
    for (const reducedMotion of [false, true]) {
      let deliver: (message: ClientMessage) => void = () => {}
      const client: BattleClient = {
        init: vi.fn(), choose: vi.fn(), forfeit: vi.fn(), terminate: vi.fn(),
        subscribe(listener) { deliver = listener; return () => {} },
      }
      const data = makeGameData()
      const hook = renderHook(() => useBattle({
        client, init: { battleSeed: 'usum-intro', player: attackers(), rival: attackers(), playerLead: 0, ai: 'trivial', maxTurns: 300 },
        translateContext: { names: data.names, trainer: { nameEs: 'Rival', category: 'leader', gender: 'M' } },
        intro: { playerLead: 'Garchomp', rivalLead: 'Snorlax' },
        introDurations: USUM_INTRO_DURATIONS, reducedMotion, initialSpeed: speed,
        playSfx: vi.fn(), playCry: vi.fn(), onFinish: vi.fn(),
      }))
      const initial = mkView()
      const view = { ...initial, player: { ...initial.player, active: 0 }, rival: { ...initial.rival, active: 0 } }
      act(() => deliver({ type: 'update', lines: [], view, request: null }))
      await settle(0)
      for (const [phase, duration] of Object.entries(USUM_INTRO_DURATIONS)) {
        expect(hook.result.current.introPhase).toBe(phase)
        await settle(duration / speed / 2)
        expect(hook.result.current.introPhase).toBe(phase)
        await settle(Math.ceil(duration / speed / 2) + 1)
      }
      expect(hook.result.current.introPhase).toBe('done')
      hook.unmount()
      vi.clearAllTimers()
    }
  })
})
