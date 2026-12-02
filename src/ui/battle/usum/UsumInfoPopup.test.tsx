import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BackButton, InfoPopup } from './UsumPieces'

describe('ventana de información USUM', () => {
  it('se cierra al tocarla y al tocar fuera de ella', () => {
    const onClose = vi.fn()
    const { container } = render(<div><button type="button">fuera</button><InfoPopup title="Llamarada" text="Puede quemar." onClose={onClose} /></div>)
    fireEvent.click(screen.getByRole('button', { name: /Llamarada/ }))
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.click(container.querySelector('[data-usum-popup-layer]')!)
    expect(onClose).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByRole('button', { name: 'fuera' }))
    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('enseña categoría, potencia y precisión bajo el título', () => {
    render(<InfoPopup title="Llamarada" subtitle="Especial · Pot. 110 · Prec. 85" text="Puede quemar." onClose={() => {}} />)
    expect(screen.getByRole('button', { name: /Llamarada\. Especial · Pot\. 110 · Prec\. 85\. Puede quemar\./ })).toBeInTheDocument()
    expect(document.querySelectorAll('canvas[data-usum-color="#a8e0ff"]')).toHaveLength(1)
  })

  it('el botón B queda pegado al borde inferior de la pantalla táctil', () => {
    render(<BackButton onBack={() => {}} />)
    const style = screen.getByRole('button').style
    expect(parseFloat(style.top) + parseFloat(style.height)).toBe(240)
  })
})

describe('icono de categoría', () => {
  it('cada categoría usa su propia placa del atlas (Estado, Físico, Especial)', async () => {
    const { categoryIconStyle } = await import('./UsumPieces')
    const at = (category: 'Physical' | 'Special' | 'Status') => String(categoryIconStyle(category, 0, 0, 41).background)
    expect(at('Status')).toContain('-5px -1px / 64px 64px')
    expect(at('Physical')).toContain('-5px -21px / 64px 64px')
    expect(at('Special')).toContain('-5px -41px / 64px 64px')
    expect(new Set([at('Status'), at('Physical'), at('Special')]).size).toBe(3)
  })
})
