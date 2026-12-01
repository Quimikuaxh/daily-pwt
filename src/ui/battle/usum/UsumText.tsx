/** Pintor de glifos de la maqueta aprobada: la celda completa evita cortar la tinta que excede el avance (DEC-114). */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { loadedImage, loadImage, tint } from '../../console/glyphSheets'
import general from '../../../../public/ui/usum/fuentes/general.json'
import combate from '../../../../public/ui/usum/fuentes/combate.json'
import numeros from '../../../../public/ui/usum/fuentes/numeros.json'
import { transparentCounters } from './usumTextRaster'
import { usumTheme } from '../../console/themes/usum'

type Glyph = { x: number; y: number; left: number; width: number; advance: number }
const FONTS = {
  general: { meta: general, src: usumTheme.asset('fuentes/general') },
  combate: { meta: combate, src: usumTheme.asset('fuentes/combate') },
  numeros: { meta: numeros, src: usumTheme.asset('fuentes/numeros') },
}
type FontName = keyof typeof FONTS

/** Ancho en píxeles de un texto con una fuente de la ROM. */
export function usumTextWidth(text: string, font: FontName = 'general') {
  const glyphs = FONTS[font].meta.glyphs as Record<string, Glyph>
  return [...text].reduce((sum, c) => sum + ((glyphs[c] ?? glyphs['?'])?.advance ?? 0), 0)
}

/** Texto ROM con sharp bilinear: ampliación entera sin suavizado y reducción lineal al tamaño físico. */
export function UsumText({ text, x, y, font = 'general', color = '#fff', outline = font === 'general' ? '#1a1a1a' : null, align = 'left', maxWidth }:
  { text: string; x: number; y: number; font?: FontName; color?: string; outline?: string | null; align?: 'left' | 'right' | 'center'; maxWidth?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { meta, src } = FONTS[font]
  const width = usumTextWidth(text, font)
  const squeeze = maxWidth && width > maxWidth ? maxWidth / width : 1
  const left = align === 'right' ? x - width * squeeze : align === 'center' ? x - width * squeeze / 2 : x
  const { cells, offset, bitmapWidth } = useMemo(() => {
    const glyphs = meta.glyphs as Record<string, Glyph>
    // Reserva celdas completas, incluso tinta fuera del avance y contorno de 1 px.
    let pen = 0
    let min = 0
    let max = width
    const cells = [...text].flatMap(c => {
      const glyph = glyphs[c] ?? glyphs['?']
      if (!glyph) return []
      const at = pen + glyph.left
      min = Math.min(min, at)
      max = Math.max(max, at + meta.cellWidth)
      pen += glyph.advance
      return [{ glyph, at }]
    })
    const offset = 1 - min
    return { cells, offset, bitmapWidth: Math.max(1, max - min + 2) }
  }, [text, meta, width])

  useLayoutEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    let cancelled = false
    const bitmap = document.createElement('canvas')
    bitmap.width = bitmapWidth
    bitmap.height = meta.cellHeight + 2
    const raster = bitmap.getContext('2d')
    if (!raster) return
    const enlarged = document.createElement('canvas')
    const enlargedContext = enlarged.getContext('2d')
    if (!enlargedContext) return
    const present = () => {
      if (cancelled) return
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.round(rect.width ? rect.width * dpr : bitmap.width))
      canvas.height = Math.max(1, Math.round(rect.height ? rect.height * dpr : bitmap.height))
      // Una sola escala entera en ambos ejes: conserva cada píxel del atlas,
      // también al comprimir nombres. El único paso fraccionario es lineal.
      const scale = Math.max(1, Math.ceil(Math.max(canvas.width / bitmap.width, canvas.height / bitmap.height)))
      enlarged.width = bitmap.width * scale
      enlarged.height = bitmap.height * scale
      enlargedContext.imageSmoothingEnabled = false
      enlargedContext.drawImage(bitmap, 0, 0, enlarged.width, enlarged.height)
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'low' // bilineal, sin el halo de filtros de mayor orden
      context.drawImage(enlarged, 0, 0, canvas.width, canvas.height)
    }
    const draw = (mask: HTMLImageElement) => {
      if (cancelled) return
      raster.clearRect(0, 0, bitmap.width, bitmap.height)
      raster.imageSmoothingEnabled = false
      const ink = tint(mask, `usum:${src}:${color}`, color)
      const shadowColor = outline ?? 'rgba(0, 0, 0, 0.45)'
      const shadow = tint(mask, `usum:${src}:${shadowColor}`, shadowColor)
      const stamp = (sheet: HTMLCanvasElement | null, dx: number, dy: number) => {
        if (!sheet) return
        for (const { glyph, at } of cells) raster.drawImage(sheet, glyph.x, glyph.y, meta.cellWidth, meta.cellHeight,
          at + offset + dx, 1 + dy, meta.cellWidth, meta.cellHeight)
      }
      // Todas las sombras salen de la máscara original: no se encadenan filtros
      // que expanden el contorno y rasterizan el conjunto a la escala del padre.
      if (outline) {
        // El contorno es exterior: no cierra los huecos de o/e del atlas.
        stamp(ink, 0, 0)
        const counters = transparentCounters(raster.getImageData(0, 0, bitmap.width, bitmap.height))
        raster.clearRect(0, 0, bitmap.width, bitmap.height)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) stamp(shadow, dx, dy)
        for (const [x, y] of counters) raster.clearRect(x, y, 1, 1)
      } else stamp(shadow, 1, 1)
      stamp(ink, 0, 0)
      present()
    }
    const ready = loadedImage(src)
    if (ready) draw(ready)
    else void loadImage(src).then(draw).catch(() => undefined)
    // El búfer final sigue la escala acumulada (consola, táctil y DPR),
    // sin cambiar cajas CSS ni depender del remuestreo de máscaras/filtros.
    let frame = 0
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(present) }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
    observer?.observe(canvas)
    const stage = canvas.closest('.bt-root, .console-stage')
    if (stage) observer?.observe(stage)
    window.addEventListener('resize', schedule)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', schedule)
    }
  }, [cells, offset, bitmapWidth, meta.cellWidth, meta.cellHeight, color, outline, src])

  return <canvas ref={ref} aria-hidden="true" data-usum-font={font} width={bitmapWidth} height={meta.cellHeight + 2}
    style={{ position: 'absolute', display: 'block', left: left - offset * squeeze, top: y - 1,
      width: bitmapWidth * squeeze, height: meta.cellHeight + 2, maxWidth: 'none', pointerEvents: 'none', imageRendering: 'auto' }} />
}
