import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import general from '../../../../public/ui/usum/fuentes/general.json'
import { UsumText, usumTextWidth, usumFitText } from './UsumText'
import { transparentCounters } from './usumTextRaster'

vi.mock('../../console/glyphSheets', () => ({
  loadedImage: () => ({}),
  loadImage: vi.fn(),
  tint: (_mask: unknown, _key: string, color: string) => ({ color }),
}))

afterEach(() => vi.restoreAllMocks())

function mockCanvases() {
  const output = {
    drawImage: vi.fn(), clearRect: vi.fn(), imageSmoothingEnabled: false, imageSmoothingQuality: '',
    getImageData: vi.fn((_: number, __: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) })),
  }
  const enlarged = { drawImage: vi.fn(), imageSmoothingEnabled: true }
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
    .mockReturnValueOnce(enlarged as unknown as CanvasRenderingContext2D)
  return { output, raster, enlarged }
}

describe('bitmap de texto USUM', () => {
  it.each([1, 2])('añade un contorno de un solo píxel físico después de rasterizar la tinta con DPR %s', dpr => {
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(dpr)
    const { output, raster, enlarged } = mockCanvases()
    const { container } = render(<UsumText text="o" x={20} y={10} color="#fff" outline="#000" />)
    const canvas = container.querySelector('canvas')!
    expect(canvas).toHaveAttribute('aria-hidden', 'true')
    expect(canvas).toHaveStyle({ imageRendering: 'auto', pointerEvents: 'none' })
    expect(canvas.style.filter).toBe('')
    expect(raster.imageSmoothingEnabled).toBe(false)
    expect(enlarged.imageSmoothingEnabled).toBe(false)
    expect(output.imageSmoothingEnabled).toBe(true)
    expect(output.imageSmoothingQuality).toBe('low')
    expect(output.drawImage.mock.calls.slice(1, 5).map(call => call.slice(1))).toEqual([[1, 0], [-1, 0], [0, 1], [0, -1]])
    expect(raster.fillRect).toHaveBeenCalledWith(0, 0, canvas.width, canvas.height)
    expect(raster.drawImage.mock.calls[0][0].color).toBe('#fff')
  })

  it.each(['general', 'combate', 'numeros'] as const)('usa escala entera intermedia y reducción bilineal para %s con DPR 2', font => {
    const { output, enlarged } = mockCanvases()
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 20.25, top: 10.1, width: 43.7, height: 24.15 } as DOMRect)
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2)
    const { container } = render(<UsumText text="50" x={0} y={0} font={font} />)
    const canvas = container.querySelector('canvas')!
    const [bitmap, , , width, height] = enlarged.drawImage.mock.calls[0]
    const scale = Math.ceil(Math.max(87 / bitmap.width, 48 / bitmap.height))
    expect(width).toBe(bitmap.width * scale)
    expect(height).toBe(bitmap.height * scale)
    expect(Number.isInteger(scale)).toBe(true)
    expect(enlarged.imageSmoothingEnabled).toBe(false)
    expect(canvas.width).toBe(87)
    expect(canvas.height).toBe(48)
    const intermediate = output.drawImage.mock.calls[0][0]
    expect(intermediate).not.toBe(bitmap)
    expect(intermediate.width).toBe(width)
    expect(intermediate.height).toBe(height)
    expect(output.drawImage).toHaveBeenNthCalledWith(1, intermediate, 0, 0, 87, 48)
    expect(output.imageSmoothingEnabled).toBe(true)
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
