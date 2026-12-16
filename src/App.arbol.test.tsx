import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { fakeApi, fakeCloud, networkError } from './test-utils/cloud'
import { makeGameData } from './test-utils/fixtures'
import { mockClient } from './test-utils/clientMock'
import { dailyModeFor } from './core/dailyMode'

vi.mock('./ui/battle-tower/TowerScreen', () => ({ default: () => null }))
vi.mock('./ui/campaign/CampaignScreen', () => ({ default: () => null }))
vi.mock('./ui/campaign-unova/unovaKit', () => ({ unovaKit: {} }))
// Hoy del Árbol real (el kit común, Jose 11/12/2026): la cabecera dice si es la beta o el daily público.
const BETA = /Daily Battle Tree\s*\(beta\)$/
const PUBLIC = /Daily Battle Tree$/
// Fecha fija de la beta (antes de la rotación del 16/12): sin ella, estos tests cambiarían de resultado según el día en que se lancen.
beforeEach(() => { window.history.replaceState(null, '', '/'); localStorage.clear(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-11T12:00:00+01:00')) })
afterEach(() => { window.history.replaceState(null, '', '/'); vi.unstubAllEnvs(); vi.useRealTimers() })

describe('entrada beta del Árbol', () => {
  it('acepta ?modo=arbol sin alterar la entrada normal del PWT', async () => {
    window.history.replaceState(null, '', '/?modo=arbol')
    render(<App data={makeGameData()} createClient={mockClient} />)
    // El Árbol y el diálogo de Modos se cargan aparte: con la máquina cargada tardan más del segundo por defecto.
    expect(await screen.findByRole('heading', { level: 1, name: BETA }, { timeout: 5000 })).toBeInTheDocument()
  })

  it('ofrece el Árbol en desarrollo en Modos con las ilustraciones aprobadas y lo abre', async () => {
    const user = userEvent.setup()
    const { container } = render(<App data={makeGameData()} createClient={mockClient} />)
    await user.click(screen.getByRole('button', { name: /Modos de juego/i }))
    const entry = await screen.findByRole('button', { name: /^Daily Battle Tree \(beta\)/ }, { timeout: 5000 })
    expect(container.querySelector('img[src$="ui/usum/vs/rojo.png"]')).toBeInTheDocument()
    expect(container.querySelector('img[src$="ui/usum/vs/azul.png"]')).toBeInTheDocument()
    await user.click(entry)
    expect(await screen.findByRole('heading', { level: 1, name: BETA }, { timeout: 5000 })).toBeInTheDocument()
  })
})


describe('acceso beta en producción', () => {
  beforeEach(() => { vi.stubEnv('DEV', false); vi.stubEnv('VITE_TEST_HOOKS', '') })

  it('abre el enlace al recibir acceso, sin esperar ni bloquear Hoy', async () => {
    let grant!: (modes: string[]) => void
    const api = fakeApi({ getBetaModes: () => new Promise((resolve) => { grant = resolve }) })
    const cloud = fakeCloud({ userId: 'beta', anonymous: false }, api)
    window.history.replaceState(null, '', '/?modo=arbol')
    render(<App data={makeGameData()} createClient={mockClient} cloud={Promise.resolve(cloud)} />)
    await waitFor(() => expect(api.getBetaModes).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('heading', { level: 1, name: BETA })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Modos de juego/i })).toBeInTheDocument()
    grant(['arbol'])
    expect(await screen.findByRole('heading', { level: 1, name: BETA })).toBeInTheDocument()
  })

  it.each(['sin acceso', 'sin sesión', 'sin nube', 'error de red'])('%s: enlace y Modos cerrados', async (scenario) => {
    const api = fakeApi({ getBetaModes: scenario === 'error de red' ? async () => { throw networkError() } : async () => [] })
    const cloud = scenario === 'sin nube' ? null : Promise.resolve(fakeCloud(scenario === 'sin sesión' ? null : { userId: 'beta', anonymous: false }, api))
    window.history.replaceState(null, '', '/?modo=arbol&betaAccess=allowed')
    const user = userEvent.setup()
    render(<App data={makeGameData()} createClient={mockClient} cloud={cloud} />)
    if (scenario === 'sin acceso' || scenario === 'error de red') await waitFor(() => expect(api.getBetaModes).toHaveBeenCalledTimes(1))
    await user.click(screen.getByRole('button', { name: /Modos de juego/i }))
    expect(await screen.findByRole('button', { name: /Nuzlocke.*Hoenn/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Daily Battle Tree/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: BETA })).not.toBeInTheDocument()
    if (scenario === 'sin sesión' || scenario === 'sin nube') expect(api.getBetaModes).not.toHaveBeenCalled()
  })

  it('una cuenta autorizada también tiene entrada en Modos', async () => {
    const user = userEvent.setup()
    const api = fakeApi({ getBetaModes: async () => ['arbol'] })
    render(<App data={makeGameData()} createClient={mockClient} cloud={Promise.resolve(fakeCloud({ userId: 'beta', anonymous: false }, api))} />)
    await waitFor(() => expect(api.getBetaModes).toHaveBeenCalledTimes(1))
    await user.click(screen.getByRole('button', { name: /Modos de juego/i }))
    await user.click(await screen.findByRole('button', { name: /^Daily Battle Tree/ }))
    expect(await screen.findByRole('heading', { level: 1, name: BETA })).toBeInTheDocument()
  })

  it('el gancho de pruebas permite simular ausencia de acceso', async () => {
    vi.stubEnv('VITE_TEST_HOOKS', '1')
    window.history.replaceState(null, '', '/?modo=arbol&betaAccess=denied')
    const user = userEvent.setup()
    render(<App data={makeGameData()} createClient={mockClient} />)
    await user.click(screen.getByRole('button', { name: /Modos de juego/i }))
    expect(await screen.findByRole('button', { name: /Nuzlocke.*Hoenn/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Daily Battle Tree/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: BETA })).not.toBeInTheDocument()
  })
})


describe('rotación pública en Hoy', () => {
  // Desde el 17/12/2026 el modo se sortea cada día (DEC-130): el esperado sale de dailyModeFor; antes, bloques semanales fijos.
  it.each<[string, boolean]>([
    ['2026-12-15', false], ['2026-12-16', true],
    ...['2026-12-17', '2026-12-20', '2026-12-23', '2026-12-29', '2026-12-30'].map((date): [string, boolean] => [date, dailyModeFor(date) === 'arbol']),
  ])('%s selecciona el modo sin acceso beta, incluso con el enlace antiguo', async (date, tree) => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TEST_HOOKS', '1')
    window.history.replaceState(null, '', `/?date=${date}&modo=arbol&betaAccess=denied`)
    render(<App data={makeGameData()} createClient={mockClient} />)
    if (tree) expect(await screen.findByRole('heading', { level: 1, name: PUBLIC })).toBeInTheDocument()
    else {
      expect(screen.queryByRole('heading', { level: 1, name: /Daily Battle Tree/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Modos de juego/i })).toBeInTheDocument()
    }
  })
})
