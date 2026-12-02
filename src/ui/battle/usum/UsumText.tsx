/** Pintor de glifos de la maqueta aprobada: la celda completa evita cortar la tinta que excede el avance (DEC-114). */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { loadedImage, loadImage, tint } from '../../console/glyphSheets'
import general from '../../../../public/ui/usum/fuentes/general.json'
import combate from '../../../../public/ui/usum/fuentes/combate.json'
import numeros from '../../../../public/ui/usum/fuentes/numeros.json'
import { sharpenCoverage, transparentCounters } from './usumTextRaster'
import { usumTheme } from '../../console/themes/usum'

type Glyph = { x: number; y: number; left: number; width: number; advance: number }
const FONTS = {
  general: { meta: general, src: usumTheme.asset('fuentes/general') },
  combate: { meta: combate, src: usumTheme.asset('fuentes/combate') },
  numeros: { meta: numeros, src: usumTheme.asset('fuentes/numeros') },
}
type FontName = keyof typeof FONTS

const RENDER_CACHE = new Map<string, HTMLCanvasElement>()
const RENDER_CACHE_MAX = 400
/** Vacía la caché de texto pintado (pruebas). */
export function clearUsumTextCache() { RENDER_CACHE.clear() }

/** Ancho en píxeles de un texto con una fuente de la ROM. */
export function usumTextWidth(text: string, font: FontName = 'general') {
  const glyphs = FONTS[font].meta.glyphs as Record<string, Glyph>
  return [...text].reduce((sum, c) => sum + ((glyphs[c] ?? glyphs['?'])?.advance ?? 0), 0)
}

/** Caja horizontal de la tinta (desde el origen del texto): empieza en el apoyo izquierdo del primer glifo y acaba en el último. */
export function usumInkSpan(text: string, font: FontName = 'general') {
  const glyphs = FONTS[font].meta.glyphs as Record<string, Glyph>
  let pen = 0
  let start = Infinity
  let end = 0
  for (const c of text) {
    const glyph = glyphs[c] ?? glyphs['?']
    if (!glyph) continue
    start = Math.min(start, pen + glyph.left)
    end = Math.max(end, pen + glyph.left + glyph.width)
    pen += glyph.advance
  }
  return start === Infinity ? { start: 0, end: 0 } : { start, end }
}

/** Abrevia dentro de un hueco lógico sin cambiar el tamaño ni las proporciones de los glifos. */
export function usumFitText(text: string, font: FontName, maxWidth?: number) {
  if (maxWidth === undefined || usumTextWidth(text, font) <= maxWidth) return text
  if (usumTextWidth('…', font) > maxWidth) return ''
  let shortened = text
  while (shortened && usumTextWidth(`${shortened}…`, font) > maxWidth) shortened = shortened.slice(0, -1)
  return `${shortened}…`
}

/** Texto ROM a resolución física final; nunca estrecha la tinta para cumplir maxWidth. */
export function UsumText({ text: fullText, x, y, font = 'general', color = '#fff', outline = font === 'general' ? '#1a1a1a' : null, align = 'left', maxWidth, keepCounters = false }:
  { text: string; x: number; y: number; font?: FontName; color?: string; outline?: string | null; align?: 'left' | 'right' | 'center'; maxWidth?: number
    /** Contorna también el hueco interior de las letras cerradas (O, D…), como los rótulos de tipo de la ROM. */
    keepCounters?: boolean }) {
  const text = useMemo(() => { return usumFitText(fullText, font, maxWidth) }, [fullText, font, maxWidth])
  const ref = useRef<HTMLCanvasElement>(null)
  const { meta, src } = FONTS[font]
  const width = usumTextWidth(text, font)
  const left = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x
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
    let inked = false // no guardes en caché un lienzo pintado antes de cargar el atlas
    const present = () => {
      if (cancelled) return
      // Restablece el anclaje lógico antes de medir: no acumules el ajuste del fotograma anterior.
      canvas.style.left = `${left - offset}px`
      canvas.style.top = `${y - 1}px`
      canvas.style.width = `${bitmapWidth}px`
      canvas.style.height = `${meta.cellHeight + 2}px`
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.round(rect.width ? rect.width * dpr : bitmap.width))
      canvas.height = Math.max(1, Math.round(rect.height ? rect.height * dpr : bitmap.height))
      if (rect.width && rect.height) {
        const scaleX = rect.width / bitmapWidth
        const scaleY = rect.height / (meta.cellHeight + 2)
        // El búfer y su caja ocupan exactamente los mismos píxeles físicos.
        canvas.style.left = `${left - offset + (Math.round(rect.left * dpr) / dpr - rect.left) / scaleX}px`
        canvas.style.top = `${y - 1 + (Math.round(rect.top * dpr) / dpr - rect.top) / scaleY}px`
        canvas.style.width = `${canvas.width / dpr / scaleX}px`
        canvas.style.height = `${canvas.height / dpr / scaleY}px`
      }
      // Caché del resultado final por texto, estilo y tamaño físico: abrir el menú de ataques repintaba 16 lienzos desde cero
      // (~140 ms de espera visible). Con la caché, volver a mostrarlos es copiar un mapa de bits.
      const key = `${text}|${font}|${color}|${outline}|${keepCounters}|${bitmapWidth}|${canvas.width}x${canvas.height}`
      const cached = RENDER_CACHE.get(key)
      if (cached) {
        context.clearRect(0, 0, canvas.width, canvas.height)
        context.drawImage(cached, 0, 0)
        return
      }
      // El atlas de la ROM es una máscara de 3DS con borde suavizado: ampliada 1,5–3 veces, cualquier remuestreo la emborrona.
      // Se amplía la cobertura con interpolación suave y se vuelve a afilar el borde (umbral en 0,5 con una rampa de ~1 píxel
      // físico), como un campo de distancia: las letras quedan definidas a cualquier escala sin perder su forma.
      // *Descartado:* ampliar entero y reducir en bilineal (sigue blando) y una fuente vectorial parecida (cambia el dibujo).
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      sharpenCoverage(context, canvas.width, canvas.height, canvas.height / bitmap.height)
      const finalInk = document.createElement('canvas')
      finalInk.width = canvas.width; finalInk.height = canvas.height
      const finalContext = finalInk.getContext('2d')
      if (!finalContext) return
      finalContext.drawImage(canvas, 0, 0)
      const shadow = document.createElement('canvas')
      shadow.width = canvas.width; shadow.height = canvas.height
      const shadowContext = shadow.getContext('2d')
      if (!shadowContext) return
      shadowContext.drawImage(finalInk, 0, 0)
      shadowContext.globalCompositeOperation = 'source-in'
      shadowContext.fillStyle = outline ?? 'rgba(0, 0, 0, 0.45)'
      shadowContext.fillRect(0, 0, shadow.width, shadow.height)
      const counters = outline && !keepCounters ? transparentCounters(context.getImageData(0, 0, canvas.width, canvas.height)) : []
      context.clearRect(0, 0, canvas.width, canvas.height)
      if (outline) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) context.drawImage(shadow, dx, dy)
        for (const [x, y] of counters) context.clearRect(x, y, 1, 1)
      } else context.drawImage(shadow, 1, 1)
      context.drawImage(finalInk, 0, 0)
      if (!inked) return
      const copy = document.createElement('canvas')
      copy.width = canvas.width; copy.height = canvas.height
      copy.getContext('2d')?.drawImage(canvas, 0, 0)
      if (RENDER_CACHE.size >= RENDER_CACHE_MAX) RENDER_CACHE.delete(RENDER_CACHE.keys().next().value!)
      RENDER_CACHE.set(key, copy)
    }
    const draw = (mask: HTMLImageElement) => {
      if (cancelled) return
      raster.clearRect(0, 0, bitmap.width, bitmap.height)
      raster.imageSmoothingEnabled = false
      const ink = tint(mask, `usum:${src}:${color}`, color)
      inked = Boolean(ink)
      if (ink) for (const { glyph, at } of cells) raster.drawImage(ink, glyph.x, glyph.y, meta.cellWidth, meta.cellHeight,
        at + offset, 1, meta.cellWidth, meta.cellHeight)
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
    // ResizeObserver no avisa al cambiar solo zoom/transform del antepasado.
    const mutations = typeof MutationObserver === 'undefined' ? null : new MutationObserver(schedule)
    for (let parent = canvas.parentElement; parent; parent = parent.parentElement) {
      mutations?.observe(parent, { attributes: true, attributeFilter: ['style', 'class', 'data-layout', 'data-scale'] })
    }
    window.addEventListener('resize', schedule)
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      observer?.disconnect()
      mutations?.disconnect()
      window.removeEventListener('resize', schedule)
    }
  }, [cells, offset, bitmapWidth, meta.cellWidth, meta.cellHeight, color, outline, src, left, y, keepCounters, text, font])

  return <canvas ref={ref} aria-hidden="true" data-usum-font={font} data-usum-color={color} width={bitmapWidth} height={meta.cellHeight + 2}
    style={{ position: 'absolute', display: 'block', left: left - offset, top: y - 1,
      width: bitmapWidth, height: meta.cellHeight + 2, maxWidth: 'none', pointerEvents: 'none', imageRendering: 'auto' }} />
}
