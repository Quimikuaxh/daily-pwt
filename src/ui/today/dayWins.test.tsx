import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { Account } from '../../cloud/account'
import { LocalStorageStore } from '../../storage/localStorageStore'
import { fakeApi, fakeCloud } from '../../test-utils/cloud'
import { makeGameData } from '../../test-utils/fixtures'
import { LAUNCH } from '../../test-utils/dates'
import { MemoryStorage } from '../../test-utils/memoryStorage'
import { setMadridTime, testMenu } from '../../test-utils/ui'
import { DAY_WINS_POLL_MS, TodayScreen } from './TodayScreen'

// UT-120 · «Victorias de jugadores: X/Y» de hoy bajo el rival (decisión de Jose, 29/10/2026).
const data = makeGameData()

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
afterEach(() => vi.useRealTimers())

async function mountToday(api = fakeApi(), withCloud = true) {
  setMadridTime(LAUNCH, 12, 0, 0)
  const storage = new MemoryStorage()
  const local = new LocalStorageStore(storage)
  if (!withCloud) {
    render(<TodayScreen data={data} onStart={vi.fn()} menu={testMenu(local)} />)
    return api
  }
  const account = new Account(Promise.resolve(fakeCloud({ userId: 'anon-1', anonymous: true }, api)), storage, local)
  await account.start()
  render(<TodayScreen data={data} onStart={vi.fn()} menu={testMenu(account.store, { account, accountState: account.getState() })} />)
  return api
}

describe('victorias del día bajo el rival (UT-120)', () => {
  it('pide las de hoy y las enseña como «Victorias de jugadores: ganadas/terminados»', async () => {
    const api = await mountToday(fakeApi({ dayWins: async () => ({ wins: 12, players: 30 }) }))
    expect(await screen.findByText('Victorias de jugadores: 12/30')).toBeInTheDocument()
    expect(api.dayWins).toHaveBeenCalledWith(LAUNCH)
  })

  it('mientras carga, la línea ya ocupa su sitio', async () => {
    await mountToday(fakeApi({ dayWins: () => new Promise(() => undefined) }))
    await waitFor(() => expect(screen.getByTestId('day-wins')).toHaveTextContent('Victorias de jugadores: …'))
  })

  it('sin cuenta configurada no sale', async () => {
    await mountToday(fakeApi(), false)
    expect(screen.queryByTestId('day-wins')).toBeNull()
  })

  // UT-278 (Jose, 23/12/2026): se actualiza solo cada minuto mientras se está en Hoy; con la pestaña oculta no pide y al volver, sí.
  it('se vuelve a pedir cada minuto con la pestaña visible, no con ella oculta, y al volver a ella', async () => {
    let wins = 12
    const api = await mountToday(fakeApi({ dayWins: async () => ({ wins, players: 30 }) }))
    expect(await screen.findByText('Victorias de jugadores: 12/30')).toBeInTheDocument()
    wins = 13
    await vi.advanceTimersByTimeAsync(DAY_WINS_POLL_MS)
    expect(await screen.findByText('Victorias de jugadores: 13/30')).toBeInTheDocument()
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const calls = vi.mocked(api.dayWins).mock.calls.length
    await vi.advanceTimersByTimeAsync(DAY_WINS_POLL_MS * 2)
    expect(api.dayWins).toHaveBeenCalledTimes(calls)
    wins = 14
    visibility.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(await screen.findByText('Victorias de jugadores: 14/30')).toBeInTheDocument()
    expect(api.dayWins).toHaveBeenCalledTimes(calls + 1)
    visibility.mockRestore()
  })
})
