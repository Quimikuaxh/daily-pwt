import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BattleScreen } from '../BattleScreen'
import { es } from '../../../i18n/es'
import { DEFAULT_SETTINGS } from '../../../storage/settings'
import { UsumTopScreen } from './UsumTopScreen'
import { UsumTouchScreen } from './UsumTouchScreen'
import { UsumPartyScreen } from './UsumPartyScreen'
import { UsumSidePanel } from './UsumSidePanel'
import { getDailyChallenge } from '../../../core/challenge'
import { makeGameData } from '../../../test-utils/fixtures'
import { mockClient, mkUpdate } from '../../../test-utils/clientMock'
import { settleIntro } from '../../../test-utils/ui'
import type { BattleGeneration } from '../../../battle/protocol'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

async function mount(generation: BattleGeneration) {
  const data = makeGameData()
  const client = mockClient()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  // Inyecta los pintores reales como ArbolScreen: los imports diferidos dependen del reloj real, no del de la intro.
  const result = render(<BattleScreen topScreen={UsumTopScreen} usumScreens={{ touch: UsumTouchScreen, party: UsumPartyScreen, side: UsumSidePanel }} generation={generation} client={client} data={data} challenge={getDailyChallenge('2026-10-17', data)}
    sound={DEFAULT_SETTINGS} onSoundChange={vi.fn()} playerLead={0} battleSeed="test" onExit={vi.fn()} onFinish={vi.fn()} />)
  const update = mkUpdate()
  if (update.type !== 'update' || !update.request?.active) throw new Error('La fixture debe ofrecer movimientos')
  Object.assign(update.request.active[0], { canMegaEvo: true, canZMove: [{ move: 'Tectonic Rage', target: 'normal' }, null, null, null] })
  client.emit(update)
  await settleIntro()
  return { ...result, client, user }
}

describe('aislamiento del tema USUM', () => {
  it.each([5, 7] as const)('Gen %i aplica tema solo a registro, sonido, rendición y salida', async generation => {
    const { user } = await mount(generation)
    await user.click(screen.getByRole('button', { name: 'Registro' }))
    expect(screen.getByRole('dialog').parentElement?.getAttribute('data-theme')).toBe(generation === 7 ? 'arbol' : null)
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Sonido' }))
    expect(screen.getByRole('dialog').parentElement?.getAttribute('data-theme')).toBe(generation === 7 ? 'arbol' : null)
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Rendirse' }))
    expect(screen.getByRole('dialog').parentElement?.getAttribute('data-theme')).toBe(generation === 7 ? 'arbol' : null)
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Salir' }))
    expect(screen.getByRole('dialog').parentElement?.getAttribute('data-theme')).toBe(generation === 7 ? 'arbol' : null)
  })

  it('abre Datos solo al pedirlo y restaura el mismo campo y mensaje al volver', async () => {
    const { user, container } = await mount(7)
    await act(() => vi.dynamicImportSettled())
    await settleIntro()
    const field = screen.getByTestId('field')
    const message = field.querySelector('.usum-message')
    const sprite = field.querySelector('.usum-mon img')
    const text = message?.textContent
    expect(container.querySelector('[data-usum-summary-top]')).toBeNull()
    await user.click(screen.getByRole('button', { name: es.battle.switchMon }))
    expect(container.querySelector('[data-usum-summary-top]')).toBeNull()
    await user.click(screen.getByRole('button', { name: es.battle.party.options.summary }))
    expect(container.querySelector('[data-usum-summary-top]')?.parentElement).toHaveClass('bt-ds')
    expect(screen.getByTestId('field')).toBe(field)
    expect(field.querySelector('.usum-mon img')).toBe(sprite)
    await user.click(screen.getByRole('button', { name: es.battle.back }))
    expect(container.querySelector('[data-usum-summary-top]')).toBeNull()
    expect(screen.getByTestId('field')).toBe(field)
    expect(field.querySelector('.usum-message')).toBe(message)
    expect(message?.textContent).toBe(text)
    await user.click(screen.getByRole('button', { name: es.battle.party.options.summary }))
    await user.keyboard('{Escape}')
    expect(container.querySelector('[data-usum-summary-top]')).toBeNull()
  })

  it('espera al inventario completo USUM antes de la intro, también sin pasar por Hoy', async () => {
    const data = makeGameData(), client = mockClient()
    let release = () => {}
    const ready = vi.fn((_urls: string[]) => new Promise<void>(resolve => { release = resolve }))
    render(<BattleScreen topScreen={UsumTopScreen} generation={7} client={client} data={data} challenge={getDailyChallenge('2026-10-17', data)}
      playerLead={0} battleSeed="preload-usum" introImages={ready} onExit={vi.fn()} onFinish={vi.fn()} />)
    client.emit(mkUpdate())
    await act(() => vi.dynamicImportSettled())
    expect(ready).toHaveBeenCalledOnce()
    const [urls] = ready.mock.calls[0]
    for (const resource of ['interfaz/fondo-menu.png', 'interfaz/menu-botones.png', 'interfaz/categorias.png', 'tipos/agua.png', 'escenario/t1.png', 'fuentes/general.png', 'pokemonicons-sheet.png']) {
      expect(urls).toContainEqual(expect.stringContaining(`/ui/usum/${resource}`))
    }
    expect(screen.getByTestId('field')).toHaveAttribute('data-intro', 'loading')
    release()
    await settleIntro()
    expect(screen.getByTestId('field')).toHaveAttribute('data-intro', 'done')
  })

  it.each([3, 5, 7] as const)('Gen %i selecciona su pantalla sin afectar al resto', async generation => {
    const { container } = await mount(generation)
    expect(screen.getByTestId('field')).toHaveClass(generation === 7 ? 'usum-top' : 'bt-top')
    expect(screen.getByTestId('battle-screen').getAttribute('data-theme')).toBe(generation === 7 ? 'usum' : null)
    if (generation !== 7) {
      expect(container.querySelector('img[src*="/ui/usum/"]')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Megaevolución' })).not.toBeInTheDocument()
      expect(container.querySelector('.bt-ds')).toHaveStyle({ width: '256px', height: '384px' })
    } else {
      expect(container.querySelector('.bt-ds')).toHaveStyle({ width: '400px', height: '544px' })
      // Al elegir la acción la caja de texto no oculta los PS del jugador, como en la maqueta.
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
    }
  })

  it.each([['mouse', 'mega'], ['keyboard', 'mega'], ['mouse', 'zmove'], ['keyboard', 'zmove']] as const)('mega y Z siguen enviando decisiones exclusivas usando %s (%s)', async (input, gimmick) => {
    const { user, client, container } = await mount(7)
    async function activate(button: HTMLElement) {
      if (input === 'mouse') await user.click(button)
      else { button.focus(); await user.keyboard('{Enter}') }
    }
    await activate(screen.getByRole('button', { name: /luchar/i }))
    await activate(screen.getByRole('button', { name: 'Megaevolución' }))
    expect(screen.getByRole('button', { name: 'Megaevolución' })).toHaveAttribute('aria-pressed', 'true')
    await activate(screen.getByRole('button', { name: 'Movimiento Z' }))
    expect(screen.getByRole('button', { name: 'Megaevolución' })).toHaveAttribute('aria-pressed', 'false')
    expect(container.querySelector('.bt-move[data-slot="2"]')).toBeDisabled()
    if (gimmick === 'mega') {
      await activate(screen.getByRole('button', { name: 'Megaevolución' }))
      expect(screen.getByRole('button', { name: 'Movimiento Z' })).toHaveAttribute('aria-pressed', 'false')
    }
    await activate(container.querySelector('.bt-move[data-slot="1"]')!)
    expect(client.choose).toHaveBeenCalledWith({ type: 'move', slot: 1, [gimmick]: true })
  })
})
