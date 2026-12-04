import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OfflineCell } from './OfflineCell'
import { OfflineBadge } from './OfflineBadge'
import { setOfflineStatus } from '../../offline/offlineStatus'
import { ModesDialog } from '../menu/ModesDialog'
import { es } from '../../i18n/es'

vi.mock('../../offline/packs', () => ({ downloadPack: vi.fn(), cancelPack: vi.fn(), deletePack: vi.fn(async () => {}), checkPack: vi.fn(), packModes: vi.fn(async () => []) }))
const packs = await import('../../offline/packs')

const setOnline = (online: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
  window.dispatchEvent(new Event(online ? 'online' : 'offline'))
}

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks() })

// UT-263 · DEC-123 · maqueta docs/maquetas/sin-conexion/.
describe('UT-263 casilla «Sin conexión» de un modo', () => {
  it('sin descargar: botón con el tamaño que descarga el paquete del modo', async () => {
    const user = userEvent.setup()
    act(() => setOfflineStatus('tower', { kind: 'missing', bytes: 98 * 1024 ** 2 }))
    render(<OfflineCell mode="tower" label="Torre Batalla" />)
    const button = screen.getByRole('button', { name: 'Preparar Torre Batalla para jugar sin conexión (98\u00a0MB)' })
    await user.click(button)
    expect(packs.downloadPack).toHaveBeenCalledWith('tower')
  })

  it('descargando: barra con el porcentaje y cancelar', async () => {
    const user = userEvent.setup()
    act(() => setOfflineStatus('tower', { kind: 'downloading', progress: 0.456, bytes: 1 }))
    render(<OfflineCell mode="tower" label="Torre Batalla" />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '45')
    expect(screen.getByText('45 %')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar la descarga de Torre Batalla' }))
    expect(packs.cancelPack).toHaveBeenCalledWith('tower')
  })

  it('listo: ✓ sin botón; el reto diario añade «hoy»', () => {
    act(() => setOfflineStatus('daily', { kind: 'ready' }))
    render(<OfflineCell mode="daily" label="Reto diario" auto />)
    expect(screen.getByRole('img', { name: 'Reto diario: listo para jugar sin conexión' })).toBeInTheDocument()
    expect(screen.getByText('hoy')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('el reto diario y el Árbol nunca llevan botón de descarga', () => {
    act(() => setOfflineStatus('arbol', { kind: 'missing', bytes: 1 }))
    render(<OfflineCell mode="arbol" label="Daily Battle Tree" auto />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('sin red no se puede empezar una descarga; un fallo ofrece reintentar', () => {
    setOnline(false)
    act(() => setOfflineStatus('nuzlocke-hoenn', { kind: 'failed', bytes: 35 * 1024 ** 2 }))
    render(<OfflineCell mode="nuzlocke-hoenn" label="Nuzlocke de Hoenn" />)
    expect(screen.getByRole('button', { name: 'La descarga de Nuzlocke de Hoenn no terminó. Reintentar' })).toBeDisabled()
  })
})

describe('UT-264 aviso «Sin conexión» y columna de Modos', () => {
  it('la etiqueta de la cabecera solo sale sin red', () => {
    setOnline(true)
    render(<OfflineBadge />)
    expect(screen.queryByRole('status')).toBeNull()
    act(() => setOnline(false))
    expect(screen.getByRole('status')).toHaveTextContent('Sin conexión')
    act(() => setOnline(true))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('Modos enseña una casilla por modo y mira qué paquetes están ya guardados', async () => {
    vi.mocked(packs.packModes).mockResolvedValue(['tower'])
    act(() => setOfflineStatus('tower', { kind: 'missing', bytes: 6 * 1024 ** 2 }))
    render(<ModesDialog offline modes={[{ id: 'tower', label: 'Torre Batalla', hint: 'Siete rivales', onOpen: () => {} }]} onClose={() => {}} />)
    expect(screen.getByRole('button', { name: 'Preparar Torre Batalla para jugar sin conexión (6\u00a0MB)' })).toBeInTheDocument()
    await vi.waitFor(() => expect(packs.checkPack).toHaveBeenCalledWith('tower'))
  })

  it('mientras el service worker se instala, las casillas salen en gris y no se pulsan', () => {
    act(() => setOfflineStatus('tower', { kind: 'missing', bytes: 6 * 1024 ** 2 }))
    act(() => setOfflineStatus('nuzlocke-hoenn', { kind: 'ready', bytes: 1 }))
    render(<><OfflineCell mode="tower" label="Torre Batalla" waiting /><OfflineCell mode="nuzlocke-hoenn" label="Nuzlocke de Hoenn" waiting /></>)
    expect(screen.getByRole('button', { name: /^Preparar Torre Batalla/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: es.offline.removeLabel('Nuzlocke de Hoenn') })).toBeDisabled()
  })

  it('sin service worker (desarrollo) no hay columna', () => {
    render(<ModesDialog modes={[{ id: 'tower', label: 'Torre Batalla', hint: 'Siete rivales', onOpen: () => {} }]} onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: /Preparar/ })).toBeNull()
  })
})

// UT-267 · DEC-123 · maqueta docs/maquetas/sin-conexion/borrar-*.png.
describe('UT-267 borrar la descarga de un modo', () => {
  it('un modo listo se pulsa, pide confirmación con el tamaño y borra al confirmar', async () => {
    const user = userEvent.setup()
    act(() => setOfflineStatus('tower', { kind: 'ready', bytes: 98 * 1024 ** 2 }))
    render(<OfflineCell mode="tower" label="Torre Batalla" />)
    await user.click(screen.getByRole('button', { name: es.offline.removeLabel('Torre Batalla') }))
    const dialog = screen.getByRole('dialog', { name: es.offline.removeTitle })
    expect(dialog).toHaveTextContent('98')
    expect(packs.deletePack).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: es.offline.removeConfirm }))
    expect(packs.deletePack).toHaveBeenCalledWith('tower')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('cancelar o Escape cierran sin borrar', async () => {
    const user = userEvent.setup()
    act(() => setOfflineStatus('tower', { kind: 'ready', bytes: 1 }))
    render(<OfflineCell mode="tower" label="Torre Batalla" />)
    const cell = screen.getByRole('button', { name: es.offline.removeLabel('Torre Batalla') })
    await user.click(cell)
    await user.click(screen.getByRole('button', { name: es.offline.removeCancel }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(cell)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(packs.deletePack).not.toHaveBeenCalled()
  })
})
