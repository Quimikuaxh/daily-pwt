import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LocalStorageStore } from '../../storage/localStorageStore'
import { MemoryStorage } from '../../test-utils/memoryStorage'
import { testMenu } from '../../test-utils/ui'
import { AppMenu } from './AppMenu'

// UT-67 · PRD §10.5 y §10.6: Ayuda (cómo se juega, reglas, mecánicas, consejos, créditos y aviso legal) y Ajustes (velocidad y borrar datos).
const mount = (over: Parameters<typeof testMenu>[1] = {}) => {
  const user = userEvent.setup()
  const store = new LocalStorageStore(new MemoryStorage())
  const menu = testMenu(store, over)
  render(<AppMenu {...menu} today="2026-10-22" />)
  return { user, store }
}

describe('AppMenu', () => {
  it.each([undefined, 'arbol'] as const)('Ajustes, confirmación y Ayuda reciben el tema de cabecera %s', async headerVariant => {
    const { user } = mount({ headerVariant })
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    const settings = await screen.findByRole('dialog', { name: 'Ajustes' })
    expect(settings.parentElement?.getAttribute('data-theme')).toBe(headerVariant ?? null)
    await user.click(within(settings).getByRole('button', { name: 'Borrar datos locales' }))
    for (const dialog of screen.getAllByRole('dialog')) expect(dialog.parentElement?.getAttribute('data-theme')).toBe(headerVariant ?? null)
    await user.keyboard('{Escape}')
    await user.click(within(settings).getByRole('button', { name: 'Cómo se juega' }))
    expect((await screen.findByRole('dialog', { name: 'Ayuda' })).parentElement?.getAttribute('data-theme')).toBe(headerVariant ?? null)
  })

  it('tres accesos con nombre: Estadísticas, Modos de juego y Ajustes', () => {
    mount()
    const nav = screen.getByRole('navigation')
    expect(within(nav).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Estadísticas', 'Modos de juego', 'Ajustes'])
  })

  it('Ayuda trae cómo se juega, reglas, mecánicas, consejos, créditos y aviso legal', async () => {
    const { user } = mount()
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    await user.click(await screen.findByRole('button', { name: 'Cómo se juega' }))
    const dialog = await screen.findByRole('dialog', { name: 'Ayuda' })
    for (const heading of ['Cómo se juega', 'Reglas del combate', 'Mecánicas de la 5.ª generación', 'Consejos', 'Estadísticas', 'Cuenta, puntos y rankings', 'Créditos', 'Aviso legal']) {
      expect(within(dialog).getByRole('heading', { name: heading })).toBeInTheDocument()
    }
    // Política de privacidad (la pide Google): página estática, en otra pestaña.
    const privacy = within(dialog).getByRole('link', { name: 'Política de privacidad' })
    expect(privacy).toHaveAttribute('href', 'privacidad.html')
    expect(privacy).toHaveAttribute('target', '_blank')
    expect(dialog).toHaveTextContent(/WikiDex/)
    expect(dialog).toHaveTextContent(/Pokémon Showdown/)
    expect(dialog).toHaveTextContent(/Super Music Collection/)
    expect(dialog).toHaveTextContent(/The Sounds Resource/)
    expect(dialog).toHaveTextContent(/no oficial/)
    expect(dialog).toHaveTextContent(/1 \+ \(6 − media de Pokémon en pie de todos los jugadores\) \/ 6/)
    expect(dialog).toHaveTextContent(/medianoche, hora de Madrid/)
  })

  it.each(['Cerrar', 'Escape'])('cerrar Ayuda con %s vuelve a Ajustes', async (action) => {
    const { user } = mount()
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    await user.click(await screen.findByRole('button', { name: 'Cómo se juega' }))
    const help = await screen.findByRole('dialog', { name: 'Ayuda' })
    if (action === 'Escape') await user.keyboard('{Escape}')
    else await user.click(within(help).getByRole('button', { name: 'Cerrar' }))
    expect(await screen.findByRole('dialog', { name: 'Ajustes' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Ayuda' })).not.toBeInTheDocument()
  })

  it('Modos abre la campaña configurada y cierra la ventana', async () => {
    const onOpen = vi.fn()
    const { user } = mount({ modes: [{ id: 'hoenn', label: 'Nuzlocke de Hoenn', hint: 'Campaña', onOpen }] })
    await user.click(screen.getByRole('button', { name: 'Modos de juego' }))
    await user.click(await screen.findByRole('button', { name: /^Nuzlocke de Hoenn/ }))
    expect(onOpen).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Ajustes: la velocidad marcada es la guardada y cambiarla avisa', async () => {
    const onSettingsChange = vi.fn()
    const { user } = mount({ settings: { speed: 2, animations: 'always', sound: true, volume: 70, pinchMusic: true, lastPokemonMusic: true }, onSettingsChange })
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    expect(await screen.findByRole('button', { name: 'x2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'x1' })).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'x4' }))
    expect(onSettingsChange).toHaveBeenCalledWith({ speed: 4, animations: 'always', sound: true, volume: 70, pinchMusic: true, lastPokemonMusic: true })
    await user.click(screen.getByRole('button', { name: 'Nunca' }))
    expect(onSettingsChange).toHaveBeenLastCalledWith({ speed: 2, animations: 'never', sound: true, volume: 70, pinchMusic: true, lastPokemonMusic: true })
  })

  // UT-77 · Sonido y volumen (DEC-57).
  it('Ajustes: silenciar y mover el volumen avisan con el valor nuevo; el volumen se lee en %', async () => {
    const onSettingsChange = vi.fn()
    const { user } = mount({ settings: { speed: 1, animations: 'always', sound: true, volume: 70, pinchMusic: true, lastPokemonMusic: true }, onSettingsChange })
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    expect(screen.getByRole('button', { name: 'Activado' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Silenciado' }))
    expect(onSettingsChange).toHaveBeenLastCalledWith({ speed: 1, animations: 'always', sound: false, volume: 70, pinchMusic: true, lastPokemonMusic: true })
    const slider = screen.getByRole('slider', { name: 'Volumen' })
    expect(slider).toHaveAttribute('aria-valuetext', '70 %')
    fireEvent.change(slider, { target: { value: '40' } })
    expect(onSettingsChange).toHaveBeenLastCalledWith({ speed: 1, animations: 'always', sound: true, volume: 40, pinchMusic: true, lastPokemonMusic: true })
  })

  it('Borrar datos locales pide confirmación; cancelar no borra y confirmar borra y avisa', async () => {
    const onClearData = vi.fn()
    const { user } = mount({ onClearData })
    await user.click(screen.getByRole('button', { name: 'Ajustes' }))
    await user.click(screen.getByRole('button', { name: 'Borrar datos locales' }))
    expect(screen.getByRole('dialog', { name: '¿Borrar todos los datos?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClearData).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Borrar datos locales' }))
    await user.click(screen.getByRole('button', { name: 'Sí, borrar' }))
    expect(onClearData).toHaveBeenCalledOnce()
    expect(screen.getByText('Datos borrados.')).toBeInTheDocument()
  })
})
