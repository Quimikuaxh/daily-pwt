import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { createPortal } from 'react-dom'
import { OverlayTheme } from './OverlayTheme'
import { Dialog } from './Dialog'
import { Modal } from './Modal'
import { DetailInspection, DetailTrigger } from './DetailInspection'
import { HistoryDialog } from '../battle/HistoryDialog'

const css = readFileSync('src/ui/common/overlayTheme.css', 'utf8')

function Surfaces() {
  return <>
    <Modal title="Ajustes" onClose={vi.fn()}><input aria-label="Nombre" /></Modal>
    <Dialog title="Rendirse" body="Confirmar" cancelLabel="Cancelar" confirmLabel="Sí" onCancel={vi.fn()} onConfirm={vi.fn()} />
    <HistoryDialog lines={['Turno 1']} onClose={vi.fn()} />
    {createPortal(<Modal title="Portal" onClose={vi.fn()}>Contenido</Modal>, document.body)}
  </>
}

describe('tema de las ventanas compartidas', () => {
  it.each([undefined, 'arbol'] as const)('tema %s llega a todas las superficies, incluso en portal', theme => {
    const { container } = render(<OverlayTheme.Provider value={theme}><Surfaces /></OverlayTheme.Provider>)
    const dialogs = screen.getAllByRole('dialog')
    expect(dialogs).toHaveLength(4)
    for (const dialog of dialogs) {
      expect(dialog.parentElement?.getAttribute('data-theme')).toBe(theme ?? null)
      expect(dialog).toHaveClass('dialog-panel')
    }
    expect(container.contains(screen.getByRole('dialog', { name: 'Portal' }))).toBe(false)
    if (!theme) {
      expect(dialogs[0].className).toBe('dialog-panel modal-panel ')
      expect(dialogs[1].className).toBe('dialog-panel')
      expect(dialogs[2].className).toBe('dialog-panel bt-history')
      expect(container.querySelector('[style]')).toBeNull()
      expect(document.body).not.toHaveAttribute('data-theme')
      // Cada regla exige el tema en la propia superficie, sin redefinir variables globales PWT.
      const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)
      for (const [, selector] of selectors) {
        for (const part of selector.split(/,(?![^()]*\))/)) {
          expect(part.trim()).toMatch(/^:is\(\.dialog-backdrop, \.detail-popover\)\[data-theme="arbol"\]/)
        }
        expect(selector).not.toContain(':root')
      }
    }
  })

  it.each([undefined, 'arbol'] as const)('ficha de DetailInspection en body conserva el tema %s', async theme => {
    const { container } = render(<OverlayTheme.Provider value={theme}><DetailInspection>
      <DetailTrigger detail={{ kind: 'ability', id: 'pressure', name: 'Presión' }}>Consultar</DetailTrigger>
    </DetailInspection></OverlayTheme.Provider>)
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }))
    const tooltip = await screen.findByRole('tooltip', { hidden: true })
    expect(tooltip.getAttribute('data-theme')).toBe(theme ?? null)
    expect(tooltip.className).toBe('detail-popover today-detail')
    expect(container.contains(tooltip)).toBe(false)
  })

  it('mantiene Escape y el foco de cancelación con tema', () => {
    const cancel = vi.fn()
    render(<OverlayTheme.Provider value="arbol"><Dialog title="Salir" body="Confirmar" cancelLabel="Cancelar" confirmLabel="Sí" onCancel={cancel} onConfirm={vi.fn()} /></OverlayTheme.Provider>)
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(cancel).toHaveBeenCalledOnce()
  })

  it('los colores de texto cumplen AA y los bordes de controles superan 3:1', () => {
    const luminance = (hex: string) => {
      const rgb = hex.match(/\w\w/g)!.map(x => parseInt(x, 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
      return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722
    }
    const contrast = (a: string, b: string) => {
      const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y)
      return (light + .05) / (dark + .05)
    }
    const token = (name: string) => css.match(new RegExp(`--overlay-${name}: #(\\w{6})`))![1]
    for (const background of [token('bg'), token('surface'), token('active'), token('hover'), token('danger')]) {
      expect(contrast(token('text'), background)).toBeGreaterThanOrEqual(4.5)
      expect(contrast(token('accent'), background)).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(token('muted'), token('surface'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(token('border'), token('surface'))).toBeGreaterThanOrEqual(3)
  })
})
