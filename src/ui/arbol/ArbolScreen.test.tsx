import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ArbolScreen from './ArbolScreen'
import { DEFAULT_SETTINGS } from '../../storage/settings'
import { MemoryStorage } from '../../test-utils/memoryStorage'
import { LocalStorageStore, STORAGE_KEY } from '../../storage/localStorageStore'
import { ARBOL_STORAGE_KEY } from './arbolModel'
import { mockClient, mkUpdate, type MockClient } from '../../test-utils/clientMock'
import { settle, settleIntro, setMadridTime } from '../../test-utils/ui'
import { getArbolChallenge } from '../../core/arbol/challenge'
import { loadArbolData } from '../../data/arbolData'
import type { EngineEnd } from '../../battle/protocol'

const DATE = '2026-11-30'
const WIN: EngineEnd = { result: 'win', reason: 'faint', turns: 10, playerAlive: 3, rivalFainted: 6, playerFainted: [true, false, true, false, true, false] }
let storage: MemoryStorage
let clients: MockClient[]
const store = () => new LocalStorageStore(storage, undefined, ARBOL_STORAGE_KEY)
function mount() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  return { user, ...render(<ArbolScreen settings={DEFAULT_SETTINGS} dateOverride={DATE} store={store()} onSettingsChange={vi.fn()} onExit={vi.fn()}
    createClient={() => { const client = mockClient(); clients.push(client); return client }} />) }
}
const official = () => screen.getByRole('button', { name: /^Combate oficial/ })
async function start(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole('button', { name: /Sacar primero/ })[2])
  await user.click(official())
}

beforeEach(() => { vi.useFakeTimers(); setMadridTime(DATE); storage = new MemoryStorage(); clients = [] })
afterEach(() => vi.useRealTimers())

describe('beta jugable del Árbol', () => {
  it('presenta el reto real, sus sprites Gen 7 y datos del rival desplegables', async () => {
    const { user, container } = mount()
    const challenge = getArbolChallenge(DATE, loadArbolData())
    expect(screen.getByRole('heading', { name: challenge.trainer.nameEs })).toBeInTheDocument()
    expect(container.querySelector('img[src*="sprites/gen7/front/"]')).toBeInTheDocument()
    expect(official()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Práctica' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Práctica' })).toHaveAccessibleDescription(/La práctica se abre al terminar/)
    const expand = screen.getByRole('button', { name: /Ver movimientos y objetos/ })
    await user.click(expand)
    expect(expand).toHaveAttribute('aria-expanded', 'true')
    expect(container.querySelectorAll('#arbol-rival-details article')).toHaveLength(6)
    expect([...container.querySelectorAll('.arbol-type')].every(img => !img.getAttribute('src')?.match(/water|fire|steel/))).toBe(true)
  })

  it('Hoy → combate Gen 7 → Resultado; el oficial gasta un intento y la práctica no modifica el historial ni el PWT', async () => {
    const { user } = mount()
    storage.setItem(STORAGE_KEY, 'datos-pwt-intactos')
    await start(user)
    expect(clients[0].init).toHaveBeenCalledWith(expect.objectContaining({ generation: 7, playerLead: 2 }))
    expect(store().getDay(DATE)).toMatchObject({ status: 'inProgress', variantId: 'arbol', battle: { leadIndex: 2 } })
    clients[0].emit(mkUpdate({ request: null, ended: WIN }))
    await settle()
    expect(screen.getByRole('img', { name: 'Victoria' })).toBeInTheDocument()
    expect(store().getDay(DATE)?.status).toBe('won')
    const bytes = storage.getItem(ARBOL_STORAGE_KEY)
    await user.click(screen.getByRole('button', { name: 'Otro combate' }))
    expect(clients).toHaveLength(2)
    expect(screen.getByTestId('battle-mode')).toHaveAttribute('data-mode', 'practice')
    clients[1].emit(mkUpdate({ request: null, ended: { ...WIN, result: 'loss', reason: 'forfeit' } }))
    await settle()
    expect(screen.getByRole('img', { name: 'Derrota' })).toBeInTheDocument()
    expect(storage.getItem(ARBOL_STORAGE_KEY)).toBe(bytes)
    expect(storage.getItem(STORAGE_KEY)).toBe('datos-pwt-intactos')
    await user.click(screen.getByRole('button', { name: 'Volver a Hoy' }))
    expect(official()).toBeDisabled()
    // Con el oficial jugado la práctica ya está abierta: el aviso de «se abre al terminar…» desaparece.
    expect(screen.queryByText(/La práctica se abre al terminar/)).not.toBeInTheDocument()
    expect(screen.getByText(/Historial del Árbol/)).toBeInTheDocument()
  })

  it('recargar permite reanudar con la semilla y el inicial guardados, sin otro intento', async () => {
    const first = mount()
    await start(first.user)
    const seed = store().getDay(DATE)?.battle?.seed
    first.unmount()
    const second = mount()
    expect(official()).toHaveTextContent('Reanudar')
    await second.user.click(official())
    expect(clients[1].init).toHaveBeenCalledWith(expect.objectContaining({ generation: 7, battleSeed: seed, playerLead: 2 }))
    expect(store().listDays()).toHaveLength(1)
    expect(screen.getByTestId('field')).toHaveAttribute('data-intro', 'done')
  })

  it('permite seleccionar mega o Z y guarda las decisiones completas', async () => {
    const { user, container } = mount()
    await start(user)
    const update = mkUpdate()
    if (update.type !== 'update' || !update.request?.active) throw new Error('Falta la petición del cliente falso')
    Object.assign(update.request.active[0], { canMegaEvo: true, canZMove: [{ move: 'Tectonic Rage', target: 'normal' }, null, null, null] })
    clients[0].emit(update)
    await settleIntro()
    await user.click(screen.getByRole('button', { name: /Luchar/i }))
    await user.click(screen.getByRole('button', { name: 'Megaevolución' }))
    await user.click(screen.getByRole('button', { name: 'Movimiento Z' }))
    expect(screen.getByRole('button', { name: 'Megaevolución' })).toHaveAttribute('aria-pressed', 'false')
    expect(container.querySelector('.bt-move[data-slot="2"]')).toBeDisabled()
    await user.click(container.querySelector<HTMLButtonElement>('.bt-move[data-slot="1"]')!)
    expect(clients[0].choose).toHaveBeenCalledWith({ type: 'move', slot: 1, zmove: true })
    expect(store().getDay(DATE)?.battle?.decisions).toEqual([{ type: 'move', slot: 1, zmove: true }])
  })

  it('cierra el oficial de ayer como derrota y conserva la separación del historial', () => {
    const previous = '2026-11-29'
    store().startOfficial({ date: previous, trainerId: 'rojo', variantId: 'arbol', challengeNumber: 1, dataVersion: 'old', startedAt: new Date().toISOString(), battle: { seed: 's', ai: 'heuristic', leadIndex: 0 } })
    mount()
    expect(store().getDay(previous)).toMatchObject({ status: 'lost', endReason: 'expired' })
    expect(store().getDay(DATE)).toBeNull()
    expect(new LocalStorageStore(storage).listDays()).toEqual([])
  })
})
