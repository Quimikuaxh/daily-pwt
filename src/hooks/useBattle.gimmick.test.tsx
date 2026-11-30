import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BattleClient, ClientMessage } from '../battle/client'
import { makeGameData } from '../test-utils/fixtures'
import { attackers } from '../test-utils/teams'
import { mkView, pMon } from '../test-utils/view'
import { settle } from '../test-utils/ui'
import { useBattle } from './useBattle'

const data = makeGameData()
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

async function mount(reducedMotion = false, speed: 1 | 2 | 4 = 1) {
  let deliver: (message: ClientMessage) => void = () => {}
  const client: BattleClient = {
    init: vi.fn(), choose: vi.fn(), forfeit: vi.fn(), terminate: vi.fn(),
    subscribe(listener) { deliver = listener; return () => {} },
  }
  const initial = mkView({ player: [pMon('charizard', 150, 150)] })
  const view = { ...initial, player: { ...initial.player, active: 0 }, rival: { ...initial.rival, active: 0 } }
  const hook = renderHook(() => useBattle({
    client, init: { battleSeed: 'mega', player: attackers(), rival: attackers(), playerLead: 0, ai: 'trivial', maxTurns: 300 },
    translateContext: { names: data.names, trainer: { nameEs: 'Rival', category: 'leader', gender: 'M' } },
    intro: { playerLead: 'Charizard', rivalLead: 'Rival' }, onFinish: vi.fn(),
    skipIntro: true, reducedMotion, initialSpeed: speed, playSfx: vi.fn(), playCry: vi.fn(),
  }))
  const emit = (lines: string[]) => act(() => deliver({ type: 'update', lines, view, request: null }))
  emit([])
  await settle(0)
  return { ...hook, emit }
}
const mega = ['|detailschange|p1a: charizard|Charizard-Mega-X, L50', '|-mega|p1a: charizard|Charizard|Charizardite X']
const attack = '|move|p1a: charizard|Flamethrower|p2a: Snorlax'

describe('cola mega/Z (DEC-115)', () => {
  it.each([1, 2, 4] as const)('esfera → forma → ataque a x%i, sin corte al adelantar', async (speed) => {
    const m = await mount(false, speed)
    m.emit([...mega, attack])
    expect(m.result.current.moveFx?.moveId).toBe('gimmick:mega')
    expect(m.result.current.view?.player.team[0].forme).toBeUndefined()
    act(() => m.result.current.advance())
    await settle(1800 / speed - 1)
    expect(m.result.current.view?.player.team[0].forme).toBeUndefined()
    expect(m.result.current.moveFx?.moveId).toBe('gimmick:mega')
    await settle(1)
    expect(m.result.current.view?.player.team[0].forme).toBe('charizardmegax')
    expect(m.result.current.moveFx?.moveId).toBe('flamethrower')
  })

  it('aura → ataque Z completo → daño, incluso al adelantar el mensaje', async () => {
    const m = await mount()
    m.emit(['|-zpower|p1a: charizard', '|move|p1a: charizard|Inferno Overdrive|p2a: Snorlax', '|-damage|p2a: Snorlax|50/100'])
    expect(m.result.current.moveFx?.moveId).toBe('gimmick:zpower')
    act(() => m.result.current.advance())
    await settle(899)
    expect(m.result.current.moveFx?.moveId).toBe('gimmick:zpower')
    await settle(1)
    expect(m.result.current.moveFx?.moveId).toBe('infernooverdrive')
    act(() => m.result.current.advance())
    await settle(2399)
    expect(m.result.current.view?.rival.team[0].hpPercent).toBe(100)
    await settle(1)
    expect(m.result.current.view?.rival.team[0].hpPercent).toBe(50)
  })

  it('sin animaciones omite esfera, aura y sus pausas; conserva el texto normal del ataque', async () => {
    const m = await mount(true)
    m.emit([...mega, '|-zpower|p1a: charizard', '|move|p1a: charizard|Inferno Overdrive|p2a: Snorlax'])
    await settle(0)
    expect(m.result.current.moveFx).toBeNull()
    expect(m.result.current.view?.player.team[0].forme).toBe('charizardmegax')
    await settle(1099)
    expect(m.result.current.canAct).toBe(false)
    await settle(1)
    expect(m.result.current.canAct).toBe(true)
  })

  it('PWT conserva 1100 ms de texto y 800 ms de barra; se puede adelantar el texto', async () => {
    const m = await mount()
    m.emit([attack, '|-damage|p2a: Snorlax|50/100'])
    await settle(1099)
    expect(m.result.current.view?.rival.team[0].hpPercent).toBe(100)
    await settle(1)
    expect(m.result.current.view?.rival.team[0].hpPercent).toBe(50)
    await settle(799)
    expect(m.result.current.canAct).toBe(false)
    await settle(1)
    expect(m.result.current.canAct).toBe(true)
    m.emit([attack, '|-damage|p2a: Snorlax|25/100'])
    act(() => m.result.current.advance())
    await settle(0)
    expect(m.result.current.view?.rival.team[0].hpPercent).toBe(25)
  })
})
