import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import general from '../../../../public/ui/usum/fuentes/general.json'
import { UsumText, usumTextWidth, usumFitText, clearUsumTextCache } from './UsumText'
import { sharpenAlpha, transparentCounters } from './usumTextRaster'

vi.mock('../../console/glyphSheets', () => ({
  loadedImage: () => ({}),
  loadImage: vi.fn(),
  tint: (_mask: unknown, _key: string, color: string) => ({ color }),
}))

afterEach(() => { vi.restoreAllMocks(); clearUsumTextCache() })

function mockCanvases() {
  const output = {
    drawImage: vi.fn(), clearRect: vi.fn(), putImageData: vi.fn(), imageSmoothingEnabled: false, imageSmoothingQuality: '',
    getImageData: vi.fn((_: number, __: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) })),
  }
  const raster = {
    clearRect: vi.fn(), drawImage: vi.fn(), fillRect: vi.fn(), imageSmoothingEnabled: true,
    getImageData: vi.fn((_: number, __: number, width: number, height: number) => ({
      width, height, data: new Uint8ClampedArray(width * height * 4),
    })),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(raster as unknown as CanvasRenderingContext2D)
    .mockReturnValueOnce(output as unknown as CanvasRenderingContext2D)
    .mockReturnValueOnce(raster as unknown as CanvasRenderingContext2D)
  return { output, raster }
}

describe('bitmap de texto USUM', () => {
  it.each([1, 2])('añade un contorno de un solo píxel físico después de rasterizar la tinta con DPR %s', dpr => {
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(dpr)
    const { output, raster } = mockCanvases()
    const { container } = render(<UsumText text="o" x={20} y={10} color="#fff" outline="#000" />)
    const canvas = container.querySelector('canvas')!
    expect(canvas).toHaveAttribute('aria-hidden', 'true')
    expect(canvas).toHaveStyle({ imageRendering: 'auto', pointerEvents: 'none' })
    expect(canvas.style.filter).toBe('')
    expect(raster.imageSmoothingEnabled).toBe(false)
    expect(output.imageSmoothingEnabled).toBe(true)
    expect(output.imageSmoothingQuality).toBe('high')
    expect(output.drawImage.mock.calls.slice(1, 5).map(call => call.slice(1))).toEqual([[1, 0], [-1, 0], [0, 1], [0, -1]])
    expect(raster.fillRect).toHaveBeenCalledWith(0, 0, canvas.width, canvas.height)
    expect(raster.drawImage.mock.calls[0][0].color).toBe('#fff')
  })

  it.each(['general', 'combate', 'numeros'] as const)('amplía la máscara de %s en un paso suave y afila el borde con DPR 2', font => {
    const { output } = mockCanvases()
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 20.25, top: 10.1, width: 43.7, height: 24.15 } as DOMRect)
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2)
    const { container } = render(<UsumText text="50" x={0} y={0} font={font} />)
    const canvas = container.querySelector('canvas')!
    expect(canvas.width).toBe(87)
    expect(canvas.height).toBe(48)
    const [bitmap, , , width, height] = output.drawImage.mock.calls[0]
    expect([width, height]).toEqual([87, 48])
    expect(bitmap.width).toBeLessThan(87)
    expect(output.imageSmoothingQuality).toBe('high')
    // El borde se afila sobre la ampliación (getImageData → putImageData) antes de añadir el contorno.
    expect(output.putImageData).toHaveBeenCalled()
    expect(output.putImageData.mock.invocationCallOrder[0]).toBeLessThan(output.drawImage.mock.invocationCallOrder[1])
  })

  it('el afilado deja una rampa de un píxel físico centrada en media cobertura', () => {
    const data = new Uint8ClampedArray([0, 0, 0, 64, 0, 0, 0, 128, 0, 0, 0, 191, 0, 0, 0, 255, 0, 0, 0, 0])
    sharpenAlpha(data, 2)
    expect([data[3], data[7], data[11], data[15], data[19]]).toEqual([1, 129, 255, 255, 0])
  })

  it('ajusta caja y origen al píxel físico sin cambiar la línea base lógica', () => {
    mockCanvases()
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 20.25, top: 10.1, width: 43.7, height: 24.15 } as DOMRect)
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2)
    const { container } = render(<UsumText text="g" x={20} y={10} />)
    const canvas = container.querySelector('canvas')!
    const width = (general.cellWidth + 2)
    const scaleX = 43.7 / width, scaleY = 24.15 / (general.cellHeight + 2)
    expect(parseFloat(canvas.style.width) * scaleX * 2).toBeCloseTo(canvas.width)
    expect(parseFloat(canvas.style.height) * scaleY * 2).toBeCloseTo(canvas.height)
    expect(parseFloat(canvas.style.left)).toBeCloseTo(19 + .25 / scaleX)
    expect(parseFloat(canvas.style.top)).toBeCloseTo(9 - .1 / scaleY)
  })

  it('reserva celda y contorno completos para Gigadrenado sin subir su línea base', () => {
    mockCanvases()
    const { container } = render(<UsumText text="Gigadrenado" x={0} y={47} />)
    const canvas = container.querySelector('canvas')!
    expect(canvas.height).toBe(general.cellHeight + 2)
    expect(canvas.height).toBeGreaterThanOrEqual(22)
    expect(canvas.style.top).toBe('46px')
  })

  it('borra los huecos interiores del contorno antes de reponer la tinta', () => {
    const { output } = mockCanvases()
    const data = new Uint8ClampedArray(5 * 5 * 4)
    for (const i of [6, 7, 8, 11, 13, 16, 17, 18]) data[i * 4 + 3] = 255
    output.getImageData.mockReturnValue({ width: 5, height: 5, data })
    render(<UsumText text="o" x={0} y={0} />)
    expect(output.clearRect).toHaveBeenCalledWith(2, 2, 1, 1)
    expect(output.clearRect.mock.invocationCallOrder.at(-1)).toBeLessThan(output.drawImage.mock.invocationCallOrder.at(-1)!)
  })

  it('con keepCounters contorna también el hueco de las letras cerradas (rótulos de tipo)', () => {
    const { output } = mockCanvases()
    const data = new Uint8ClampedArray(5 * 5 * 4)
    for (const i of [6, 7, 8, 11, 13, 16, 17, 18]) data[i * 4 + 3] = 255
    output.getImageData.mockReturnValue({ width: 5, height: 5, data })
    render(<UsumText text="O" x={0} y={0} font="combate" outline="#443333" keepCounters />)
    expect(output.clearRect).not.toHaveBeenCalledWith(2, 2, 1, 1)
  })

  it('conserva proporciones y anclaje aunque maxWidth sea menor que el texto', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container } = render(<UsumText text="Movimiento largo" x={200} y={10} align="right" maxWidth={80} />)
    const canvas = container.querySelector('canvas')!
    expect(parseFloat(canvas.style.width)).toBe(canvas.width)
    expect(parseFloat(canvas.style.left) + 1).toBeCloseTo(200 - usumTextWidth(usumFitText('Movimiento largo', 'general', 80)))
    expect(canvas.style.transform).toBe('')
  })
})

describe('huecos transparentes del atlas', () => {
  function mask(rows: string[]) {
    return { width: rows[0].length, height: rows.length,
      data: new Uint8ClampedArray(rows.flatMap(row => [...row].flatMap(c => [255, 255, 255, c === '#' ? 255 : 0]))) }
  }
  it('conserva huecos de 1 px, incluidos los separados en diagonal de la e, sin borrar el exterior', () => {
    expect(transparentCounters(mask(['.......', '.#####.', '.##.##.', '.#.###.', '.#####.', '.......'])))
      .toEqual([[3, 2], [2, 3]])
  })
  it('no confunde espacios o aperturas al exterior con huecos interiores', () => {
    expect(transparentCounters(mask(['.....', '.###.', '.#...', '.###.', '.....']))).toEqual([])
  })
})

describe('caché de texto pintado', () => {
  it('reutiliza el mapa de bits al volver a montar el mismo texto con el mismo tamaño físico', () => {
    const first = mockCanvases()
    render(<UsumText text="Rayo" x={0} y={0} outline="#000" />).unmount()
    // Pintado completo: ampliación, cuatro desplazamientos del contorno y tinta final.
    expect(first.output.drawImage.mock.calls.length).toBeGreaterThanOrEqual(6)
    vi.restoreAllMocks()
    const second = mockCanvases()
    render(<UsumText text="Rayo" x={0} y={0} outline="#000" />)
    expect(second.output.drawImage).toHaveBeenCalledTimes(1)
    expect(second.output.getImageData).not.toHaveBeenCalled()
  })
})

describe('píldoras de tipo', () => {
  it('centran la tinta del rótulo dentro de la píldora, sin tocar el borde', async () => {
    const { TypePiece } = await import('./UsumPieces')
    const { usumInkSpan } = await import('./UsumText')
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    for (const [type, width] of [['Electric', 56], ['Fire', 50], ['Ghost', 50]] as const) {
      const { container, unmount } = render(<TypePiece type={type} x={0} y={0} width={width} />)
      const pill = container.querySelector('.usum-type-pill') as HTMLElement
      expect(pill.querySelector('img')).toBeNull()
      const wrapper = pill.firstElementChild as HTMLElement
      const scale = Number(/scale\(([\d.]+)\)/.exec(wrapper.style.transform)![1])
      const label = { Electric: 'ELÉCTRICO', Fire: 'FUEGO', Ghost: 'FANTASMA' }[type]
      const ink = usumInkSpan(label, 'combate')
      const left = parseFloat(wrapper.style.left) + ink.start * scale
      const right = width - 3 - (parseFloat(wrapper.style.left) + ink.end * scale)
      expect(Math.abs(left - right)).toBeLessThanOrEqual(1.2)
      expect(Math.min(left, right)).toBeGreaterThanOrEqual(2.9)
      unmount()
    }
  })
})
