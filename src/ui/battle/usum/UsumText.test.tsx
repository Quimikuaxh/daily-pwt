import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import general from '../../../../public/ui/usum/fuentes/general.json'
import { UsumText, usumTextWidth } from './UsumText'
import { transparentCounters } from './usumTextRaster'

vi.mock('../../console/glyphSheets', () => ({
  loadedImage: () => ({}),
  loadImage: vi.fn(),
  tint: (_mask: unknown, _key: string, color: string) => ({ color }),
}))

afterEach(() => vi.restoreAllMocks())

function mockCanvases() {
  const output = { drawImage: vi.fn(), imageSmoothingEnabled: false, imageSmoothingQuality: '' }
  const enlarged = { drawImage: vi.fn(), imageSmoothingEnabled: true }
  const raster = {
    clearRect: vi.fn(), drawImage: vi.fn(), imageSmoothingEnabled: true,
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
  it('pinta el contorno desde cuatro copias de la máscara y la tinta al final', () => {
    const { output, raster, enlarged } = mockCanvases()
    const { container } = render(<UsumText text="o" x={20} y={10} color="#fff" outline="#000" />)
    const canvas = container.querySelector('canvas')!
    const glyph = general.glyphs.o
    expect(canvas).toHaveAttribute('aria-hidden', 'true')
    expect(canvas).toHaveStyle({ imageRendering: 'auto', pointerEvents: 'none' })
    expect(canvas.style.filter).toBe('')
    expect(raster.imageSmoothingEnabled).toBe(false)
    expect(enlarged.imageSmoothingEnabled).toBe(false)
    expect(output.imageSmoothingEnabled).toBe(true)
    expect(output.imageSmoothingQuality).toBe('low')
    expect(raster.drawImage.mock.calls.map(call => call[0].color)).toEqual(['#fff', '#000', '#000', '#000', '#000', '#fff'])
    expect(raster.drawImage.mock.calls.slice(1).map(call => call.slice(-4, -2))).toEqual([
      [glyph.left + 2, 1], [glyph.left, 1], [glyph.left + 1, 2], [glyph.left + 1, 0], [glyph.left + 1, 1],
    ])
    expect(canvas.width).toBeGreaterThanOrEqual(glyph.left + general.cellWidth + 2)
  })

  it.each(['general', 'combate', 'numeros'] as const)('usa escala entera intermedia y reducción bilineal para %s con DPR 2', font => {
    const { output, enlarged } = mockCanvases()
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 43.7, height: 24.15 } as DOMRect)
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
    expect(output.drawImage).toHaveBeenLastCalledWith(intermediate, 0, 0, 87, 48)
    expect(output.imageSmoothingEnabled).toBe(true)
  })

  it('borra los huecos interiores del contorno antes de reponer la tinta', () => {
    const { raster } = mockCanvases()
    const data = new Uint8ClampedArray(5 * 5 * 4)
    for (const i of [6, 7, 8, 11, 13, 16, 17, 18]) data[i * 4 + 3] = 255
    raster.getImageData.mockReturnValue({ width: 5, height: 5, data })
    render(<UsumText text="o" x={0} y={0} />)
    expect(raster.clearRect).toHaveBeenCalledWith(2, 2, 1, 1)
    expect(raster.clearRect.mock.invocationCallOrder.at(-1)).toBeLessThan(raster.drawImage.mock.invocationCallOrder.at(-1)!)
  })

  it('comprime nombres largos y conserva el anclaje derecho sin transform', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container } = render(<UsumText text="Movimiento largo" x={200} y={10} align="right" maxWidth={80} />)
    const canvas = container.querySelector('canvas')!
    const squeeze = 80 / usumTextWidth('Movimiento largo')
    expect(parseFloat(canvas.style.width) / canvas.width).toBeCloseTo(squeeze)
    expect(parseFloat(canvas.style.left) + squeeze).toBeCloseTo(120)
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
