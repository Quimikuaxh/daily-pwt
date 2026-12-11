import { es } from '../../i18n/es'
import { readFileSync } from 'node:fs'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../App'
import { makeGameData } from '../../test-utils/fixtures'
import { LocalStorageStore, STORAGE_KEY } from '../../storage/localStorageStore'
import { ARBOL_STORAGE_KEY } from './arbolModel'
import { mockClient, mkUpdate, type MockClient } from '../../test-utils/clientMock'
import { settle, settleIntro, setMadridTime } from '../../test-utils/ui'
import { getArbolChallenge } from '../../core/arbol/challenge'
import { loadArbolData } from '../../data/arbolData'
import { Account } from '../../cloud/account'
import type { EngineEnd } from '../../battle/protocol'

const DATE = '2026-11-30'
const WIN: EngineEnd = { result: 'win', reason: 'faint', turns: 10, playerAlive: 3, rivalFainted: 6, playerFainted: [true, false, true, false, true, false] }
// El Árbol va por el Hoy, el combate y el Resultado comunes de `App` (Jose, 11/12/2026: las mismas funciones que el PWT).
const storage = localStorage
let clients: MockClient[]
const store = () => new LocalStorageStore(storage, undefined, ARBOL_STORAGE_KEY)
async function mount(date = DATE) {
  window.history.replaceState(null, '', `/?modo=arbol&date=${date}`)
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const view = render(<App data={makeGameData()} createClient={() => { const client = mockClient(); clients.push(client); return client }} />)
  // El kit del Árbol llega con un import diferido.
  await act(() => vi.dynamicImportSettled())
  await settle(0)
  screen.getAllByRole('button', { name: /Sacar primero/ })
  return { user, ...view }
}
async function settleResult() {
  await settle()
  await act(() => vi.dynamicImportSettled())
  await settle(0)
}
const official = () => screen.getByRole('button', { name: /^Combate oficial/ })
async function start(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole('button', { name: /Sacar primero/ })[2])
  await user.click(official())
}

beforeEach(() => { vi.useFakeTimers(); setMadridTime(DATE); localStorage.clear(); clients = []; vi.stubEnv('VITE_TEST_HOOKS', '1') })
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllEnvs(); window.history.replaceState(null, '', '/') })

describe('beta jugable del Árbol', () => {
  it('reutiliza cabecera y paneles PWT con los mismos iconos que el PWT, cuenta atrás, beta y vuelta al PWT', async () => {
    const { user, container } = await mount()
    const header = screen.getByRole('banner')
    expect(header).toHaveAttribute('data-theme', 'arbol')
    expect(within(header).getByRole('heading', { name: /Daily Battle Tree.*beta/ })).toBeInTheDocument()
    expect(header.querySelector('.challenge-number')).toHaveTextContent(`#${getArbolChallenge(DATE, loadArbolData()).number}`)
    expect(header.querySelector('time')?.textContent).toMatch(/^\d{2}:\d{2}:\d{2}$/)
    // Los mismos botones que el PWT sin cuenta (Estadísticas, Modos, Ajustes); con cuenta, también Cuenta e Historial (App.test).
    for (const label of ['Estadísticas', 'Modos de juego', 'Ajustes']) {
      const button = within(header).getByRole('button', { name: label })
      expect(button.querySelector('svg')).toHaveClass('header-icon')
    }
    for (const label of ['Estadísticas', 'Ajustes']) {
      await user.click(within(header).getByRole('button', { name: label }))
      await act(() => vi.dynamicImportSettled())
      await settle(0)
      expect(screen.getByRole('dialog', { name: label })).toBeInTheDocument()
      expect(screen.getByRole('dialog', { name: label }).parentElement).toHaveAttribute('data-theme', 'arbol')
      await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    }
    // El historial ya no va abajo, como en el PWT (Jose, 11/12/2026).
    expect(screen.queryByText(/Historial del Árbol/)).not.toBeInTheDocument()
    expect(container.querySelector('.today-footer')).toBeInTheDocument()
    await user.click(within(header).getByRole('button', { name: /Volver al PWT/ }))
    expect(screen.getByRole('banner')).not.toHaveAttribute('data-theme')
    expect(storage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('el tema de cabecera conserva contraste AA en reposo, hover y pulsado, sin trama', () => {
    const css = readFileSync('src/index.css', 'utf8')
    const theme = css.match(/\.today-header\[data-theme="arbol"\] \{([^}]+)\}/)![1]
    const token = (name: string) => theme.match(new RegExp(`--header-${name}: (#[a-f0-9]{6})`))![1]
    const luminance = (hex: string) => {
      const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
      return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722
    }
    for (const state of ['surface', 'hover', 'active']) {
      expect((luminance(token('ink')) + .05) / (luminance(token(state)) + .05)).toBeGreaterThanOrEqual(4.5)
    }
    expect(css).toContain('--plate-texture: none')
    expect(css).toContain('.header-action:focus-visible')
  })

  it('presenta el reto real, sus sprites Gen 7 y datos del rival desplegables', async () => {
    const { user, container } = await mount()
    const challenge = getArbolChallenge(DATE, loadArbolData())
    expect(screen.getByRole('heading', { name: challenge.trainer.nameEs })).toBeInTheDocument()
    expect(container.querySelector('img[src*="sprites/gen7/front/"]')).toBeInTheDocument()
    expect(official()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Práctica' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Práctica' })).toHaveAccessibleDescription(/La práctica se abre al terminar/)
    const expand = screen.getByRole('button', { name: /Ver movimientos y objetos/ })
    await user.click(expand)
    expect(expand).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById(expand.getAttribute('aria-controls')!)!.querySelectorAll('article')).toHaveLength(6)
    expect([...container.querySelectorAll('.arbol-type')].every(img => !img.getAttribute('src')?.match(/water|fire|steel/))).toBe(true)
  })

  it('consulta objeto y habilidad con un toque, sin desplegables y con texto de Gen 7', async () => {
    const { user, container } = await mount()
    const card = container.querySelector('.arbol-team-card')!
    const facts = card.querySelector('.mon-facts')!
    expect(facts.querySelector('details')).toBeNull()
    const triggers = within(facts as HTMLElement).getAllByRole('button')
    expect(triggers).toHaveLength(2)
    // jsdom no calcula geometría: simula el ancla y el alto de la ficha para comprobar su visibilidad real.
    // jsdom pone la barra fija de combate (la del PWT) en y = 0: se coloca abajo, donde está en la página.
    vi.spyOn(container.querySelector('.fight-bar')!, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 700, 1000, 68))
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(120)
    for (const trigger of triggers) {
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 100, 160, 44))
      await user.click(trigger)
      await act(() => vi.dynamicImportSettled())
      await settle(0)
      const tooltip = screen.getByRole('tooltip')
      expect(tooltip).toHaveTextContent(trigger.textContent!)
      const challenge = getArbolChallenge(DATE, loadArbolData())
      const member = challenge.playerTeam[0]
      const descriptions = (await import('../../generated/arbol/descriptions-es.json')).default
      expect(tooltip).toHaveTextContent(trigger === triggers[0] ? descriptions.items[member.item as keyof typeof descriptions.items] : descriptions.abilities[member.ability as keyof typeof descriptions.abilities])
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    }
    height.mockRestore()
    expect(card.querySelector('.arbol-moves details')).toBeNull()
    expect(card.querySelectorAll('.arbol-moves .move-row')).toHaveLength(4)
  })

  it('reutiliza las fichas PWT de movimientos con datos y descripciones Gen 7', async () => {
    const { user, container } = await mount()
    expect(screen.queryByText(/Beta: progreso guardado/)).not.toBeInTheDocument()
    const card = container.querySelector('.arbol-team-card')!
    const moves = card.querySelectorAll<HTMLButtonElement>('.move-list .move-row')
    expect(moves).toHaveLength(4)
    vi.spyOn(container.querySelector('.fight-bar')!, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 700, 1000, 68))
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(120)
    const data = loadArbolData()
    const member = getArbolChallenge(DATE, data).playerTeam[0]
    const descriptions = (await import('../../generated/arbol/descriptions-es.json')).default
    for (const [i, move] of [...moves].entries()) {
      expect(move.querySelector('.category-icon')).toBeInTheDocument()
      expect(move.querySelector('.move-type')).not.toBeEmptyDOMElement()
      // Rótulo de tipo de USUM, no el chip de Gen 5 del PWT (Jose: «los tipos se ven mal»).
      expect(move.querySelector('.move-type img.arbol-type')).toHaveAttribute('src', expect.stringContaining('/ui/usum/tipos/'))
      expect(move.querySelector('.move-type .type-badge')).toBeNull()
      expect(move).toHaveTextContent('PP')
      vi.spyOn(move, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 100, 160, 44))
      await user.click(move)
      await act(() => vi.dynamicImportSettled())
      await settle(0)
      const tooltip = screen.getByRole('tooltip')
      expect(tooltip).toHaveTextContent(descriptions.moves[member.moves[i] as keyof typeof descriptions.moves])
      const facts = tooltip.querySelector('.bt-side-move-facts')!
      expect(facts).toHaveTextContent('PP')
      expect(facts).toHaveTextContent(String(Math.floor(data.dex.moves[member.moves[i]].pp * 8 / 5)))
      fireEvent.keyDown(document, { key: 'Escape' })
    }
  })

  it('Hoy → combate Gen 7 → Resultado; el oficial gasta un intento y la práctica no modifica el historial ni el PWT', async () => {
    storage.setItem(STORAGE_KEY, 'datos-pwt-intactos')
    const { user } = await mount()
    await start(user)
    expect(clients[0].init).toHaveBeenCalledWith(expect.objectContaining({ generation: 7, playerLead: 2 }))
    expect(store().getDay(DATE)).toMatchObject({ status: 'inProgress', variantId: 'arbol', battle: { leadIndex: 2 } })
    clients[0].emit(mkUpdate({ request: null, ended: WIN }))
    await settleResult()
    expect(screen.getByRole('img', { name: 'Victoria' })).toBeInTheDocument()
    // Las mismas piezas que el Resultado del PWT: estadísticas del oficial y su repetición.
    expect(screen.getByText(es.stats.played)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: es.result.watchReplay })).toBeInTheDocument()
    expect(store().getDay(DATE)?.status).toBe('won')
    // UT-275 (Jose, 10/12/2026): el oficial tiene «Copiar», como el PWT; la práctica, no.
    expect(screen.getByRole('button', { name: es.share.button })).toBeInTheDocument()
    const bytes = storage.getItem(ARBOL_STORAGE_KEY)
    await user.click(screen.getByRole('button', { name: 'Otro combate' }))
    expect(clients).toHaveLength(2)
    expect(screen.getByTestId('battle-mode')).toHaveAttribute('data-mode', 'practice')
    clients[1].emit(mkUpdate({ request: null, ended: { ...WIN, result: 'loss', reason: 'forfeit' } }))
    await settleResult()
    expect(screen.getByRole('img', { name: 'Derrota' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: es.share.button })).not.toBeInTheDocument()
    expect(storage.getItem(ARBOL_STORAGE_KEY)).toBe(bytes)
    expect(storage.getItem(STORAGE_KEY)).toBe('datos-pwt-intactos')
    await user.click(screen.getByRole('button', { name: 'Volver a Hoy' }))
    expect(official()).toBeDisabled()
    expect(screen.getByTestId('official-status')).toHaveTextContent(/Victoria/i)
    // Con el oficial jugado la práctica ya está abierta: el aviso de «se abre al terminar…» desaparece.
    expect(screen.queryByText(/La práctica se abre al terminar/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Historial del Árbol/)).not.toBeInTheDocument()
  })

  it('recargar permite reanudar con la semilla y el inicial guardados, sin otro intento', async () => {
    const first = await mount()
    await start(first.user)
    const seed = store().getDay(DATE)?.battle?.seed
    first.unmount()
    const second = await mount()
    expect(official()).toHaveTextContent('Reanudar')
    await second.user.click(official())
    expect(clients[1].init).toHaveBeenCalledWith(expect.objectContaining({ generation: 7, battleSeed: seed, playerLead: 2 }))
    expect(store().listDays()).toHaveLength(1)
    expect(screen.getByTestId('field')).toHaveAttribute('data-intro', 'done')
  })

  it('permite seleccionar mega o Z y guarda las decisiones completas', async () => {
    const { user, container } = await mount()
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

  it('cierra el oficial de ayer como derrota y conserva la separación del historial', async () => {
    const previous = '2026-11-29'
    store().startOfficial({ date: previous, trainerId: 'rojo', variantId: 'arbol', challengeNumber: 1, dataVersion: 'old', startedAt: new Date().toISOString(), battle: { seed: 's', ai: 'heuristic', leadIndex: 0 } })
    await mount()
    expect(store().getDay(previous)).toMatchObject({ status: 'lost', endReason: 'expired' })
    expect(store().getDay(DATE)).toBeNull()
    expect(new LocalStorageStore(storage).listDays()).toEqual([])
  })
})

describe('Árbol en el daily público', () => {
  it('guarda el #54 en el almacén común, como el PWT', async () => {
    const date = '2026-12-16'
    setMadridTime(date)
    const { user } = await mount(date)
    expect(screen.queryByText('(beta)')).not.toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /Sacar primero/ })[0])
    await user.click(official())
    expect(new LocalStorageStore(storage).getDay(date)).toMatchObject({ mode: 'arbol', challengeNumber: 54, status: 'inProgress', variantId: 'arbol' })
    expect(store().listDays()).toEqual([])
  })
})
