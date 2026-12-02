/** Piezas compartidas por los menús USUM; coordenadas de las maquetas aprobadas. */
import { useContext, useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import { usumTheme } from '../../console/themes/usum'
import { BattleDescriptions } from '../side/BattleDetailCard'
import { UsumText, usumInkSpan, usumTextWidth } from './UsumText'
import { loadedImage, loadImage } from '../../console/glyphSheets'

export const asset = usumTheme.asset
export const box = (left: number, top: number, width?: number, height?: number): CSSProperties => ({ position: 'absolute', left, top, width, height })
export const TYPE_COLORS: Record<string, string> = {
  Water: '#3a8fe6', Fairy: '#f070b8', Ice: '#48d0d8', Normal: '#a8a8a0', Fire: '#f0603a', Grass: '#5cc048', Dark: '#5a4a48',
  Dragon: '#5a5ae0', Ground: '#c8a050', Fighting: '#c84838', Flying: '#88a0f0', Psychic: '#f05898', Bug: '#98b828', Rock: '#b8a058',
  Ghost: '#6a58a8', Steel: '#98a8b8', Electric: '#f0c828', Poison: '#a050b0',
}
export function Piece({ name, x, y, w, h, style }: { name: string; x: number; y: number; w: number; h: number; style?: CSSProperties }) {
  return <img alt="" src={asset(`interfaz/${name}`)} style={{ ...box(x, y, w, h), ...style }} />
}
/** Colores de las píldoras de tipo, medidos en `tipos/*.png` de la ROM: borde claro, brillo, relleno. */
const TYPE_PILLS: Record<string, [string, string, string]> = {
  Water: ['#cceeff', '#77bbff', '#3399ff'], Fairy: ['#ffeeff', '#ffccff', '#ffaaff'], Ice: ['#ddffff', '#aaeeff', '#77ddff'],
  Normal: ['#eeeeee', '#ddcccc', '#aaa597'], Fire: ['#ffccbb', '#ff8877', '#ff4422'], Grass: ['#ddffcc', '#aadd88', '#77cc55'],
  Dark: ['#ddcccc', '#aa9988', '#775544'], Dragon: ['#ddddff', '#aa99ee', '#7766ee'], Ground: ['#ffeecc', '#eecc99', '#ddbb55'],
  Fighting: ['#eecccc', '#dd9988', '#bb5544'], Flying: ['#ddeeff', '#99bbff', '#6699ff'], Psychic: ['#ffccdd', '#ff99bb', '#ff5599'],
  Bug: ['#eeeebb', '#ccdd66', '#aabb22'], Rock: ['#eeeedd', '#ddcc99', '#bbaa66'], Ghost: ['#ddddee', '#9999cc', '#6666bb'],
  Steel: ['#eeeeee', '#ccccdd', '#a0a0b4'], Electric: ['#ffeecc', '#ffdd77', '#ffcc33'], Poison: ['#eeccee', '#cc88bb', '#aa5599'],
}

/**
 * Píldora de tipo redibujada (Jose, 01/12/2026: «lo de los tipos no se ve definido»): el original de la ROM mide 50 × 20 px y se
 * pinta a 1,5–3 aumentos, así que cualquier remuestreo lo deja blando. Se dibuja con CSS (colores y borde de la ROM) y el rótulo con
 * la fuente de combate de la ROM, afilada por `UsumText`, con escala uniforme para que quepa. *Descartado:* ampliar el PNG con
 * vecino más cercano y reducir en bilineal (apenas mejora) y el píxel duro (bordes en escalera).
 */
export function TypePiece({ type, x, y, width: pillWidth = 50 }: { type: string | null; x: number; y: number; width?: number }) {
  const colors = type ? TYPE_PILLS[type] : undefined
  const label = type ? esArbol.typePills[type] : undefined
  if (!colors || !label) return null
  const [rim, light, fill] = colors
  const ink = usumInkSpan(label, 'combate')
  const scale = Math.min(0.95, (pillWidth - 10) / (ink.end - ink.start))
  const inner = pillWidth - 3, inner17 = 17 // caja interior: 1,5 px de borde por lado
  return <span className="usum-type-pill" data-type={type} style={{ ...box(x, y, pillWidth, 20), boxSizing: 'border-box', borderRadius: 10,
    border: '1.5px solid #222', background: `linear-gradient(${rim} 0 8%, ${light} 14%, ${fill} 38% 72%, ${light} 88%, ${rim} 96%)`, overflow: 'hidden' }}>
    {/* Centrado por la tinta real: el avance deja aire a la derecha y descentraba el rótulo (la última letra tocaba el borde y
        perdía el contorno). Mayúsculas de la fuente de combate: filas 3–14 de la celda (centro 8,5). Los ajustes de −0,5 y +1 compensan
        el contorno y el borde superior, medidos sobre la tinta pintada en el navegador. */}
    <span style={{ position: 'absolute', left: inner / 2 - (ink.start + ink.end) / 2 * scale - 0.5, top: inner17 / 2 - 8.5 * scale + 1, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
      <UsumText text={label} x={0} y={0} font="combate" color="#fff" outline="#443333" keepCounters />
    </span>
  </span>
}

export function BackButton({ onBack }: { onBack: () => void }) {
  const shape = `url(${asset('interfaz/atras-mascara')})`
  return <button type="button" className="usum-control usum-back" aria-label={es.battle.back} onClick={onBack} style={box(-4, 208, 46, 32)}>
    <span style={{ ...box(3, 3, 46, 32), background: '#0006', maskImage: shape, maskSize: '100% 100%' }} />
    <span style={{ ...box(0, 0, 46, 32), background: `url(${asset('interfaz/atras')}) 0 0 / 100% 100%`, maskImage: shape, maskSize: '100% 100%' }} />
    <Piece name="boton-b" x={29} y={1} w={16} h={16} />
  </button>
}

/** Mapa de degradado para el cuerpo y marco estirado de Battle_PLT_LOW_002. No multipliques el cuerpo: apaga sus ondas (maqueta aprobada). */
export function MoveFrame({ color, x = 0, y = 0 }: { color: string; x?: number; y?: number }) {
  const ref = useRef(null as HTMLCanvasElement | null)
  useEffect(() => {
    let disposed = false
    const body = new Image(), line = new Image()
    function draw() {
      if (disposed || !body.complete || !line.complete || !body.naturalWidth || !line.naturalWidth) return
      const ctx = ref.current?.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, 182, 48)
      ctx.globalCompositeOperation = 'source-over'
      ctx.drawImage(body, 2, 0)
      const pixels = ctx.getImageData(0, 0, 182, 48)
      const rgb = [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16))
      const dark = rgb.map(c => c * .78), light = rgb.map(c => c * .7 + 255 * .3)
      for (let p = 0; pixels.data.length > p; p += 4) {
        const l = (pixels.data[p] + pixels.data[p + 1] + pixels.data[p + 2]) / 765
        const from = .5 > l ? dark : rgb, to = .5 > l ? rgb : light
        const f = .5 > l ? l * 2 : (l - .5) * 2
        for (let k = 0; 3 > k; k++) pixels.data[p + k] = from[k] + (to[k] - from[k]) * f
      }
      ctx.putImageData(pixels, 0, 0)
      // El marco usa su última columna para prolongar las líneas horizontales, sin estirar el pico.
      const frame = document.createElement('canvas')
      frame.width = 180; frame.height = 48
      const f = frame.getContext('2d')!
      f.drawImage(line, 0, 0)
      f.drawImage(line, 31, 0, 1, 48, 32, 0, 148, 48)
      const shape = document.createElement('canvas')
      shape.width = 180; shape.height = 48
      shape.getContext('2d')!.drawImage(frame, 0, 0)
      const gradient = f.createLinearGradient(0, 0, 0, 48)
      gradient.addColorStop(0, '#fff'); gradient.addColorStop(1, 'rgb(123,112,80)')
      f.globalCompositeOperation = 'multiply'
      f.fillStyle = gradient; f.fillRect(0, 0, 180, 48)
      f.globalCompositeOperation = 'destination-in'
      f.drawImage(shape, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.drawImage(frame, 0, 0)
    }
    body.onload = line.onload = draw
    body.src = asset('interfaz/movimiento-cuerpo'); line.src = asset('interfaz/movimiento-marco')
    return () => { disposed = true }
  }, [color])
  return <canvas aria-hidden="true" ref={ref} width={182} height={48} style={{ ...box(x - 2, y, 182, 48), filter: 'drop-shadow(2px 3px 0 #0006)' }} />
}

/** Compón las tres piezas en un único bitmap: el centro toma solo una columna,
 * no una imagen transformada cuyo borde puede sangrar al muestrear a escala fraccionaria. */
export function paintListButton(context: CanvasRenderingContext2D, left: HTMLImageElement, right: HTMLImageElement, width: number) {
  context.clearRect(0, 0, width, 28)
  context.drawImage(left, 15, 0, 1, 28, 15, 0, width - 30, 28)
  context.drawImage(left, 0, 0, 16, 28, 0, 0, 16, 28)
  context.drawImage(right, 0, 0, 16, 28, width - 16, 0, 16, 28)
}

export function ListButton({ x, y, w, label, onClick, disabled }: { x: number; y: number; w: number; label: string; onClick: () => void; disabled?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    let disposed = false
    const paths = ['izquierda', 'derecha'].map(side => asset(`interfaz/boton-blanco-${side}`))
    const draw = (images: HTMLImageElement[]) => {
      const context = ref.current?.getContext('2d')
      if (!disposed && context) paintListButton(context, images[0], images[1], w)
    }
    const ready = paths.map(loadedImage)
    if (ready.every((image): image is HTMLImageElement => !!image)) draw(ready)
    else void Promise.all(paths.map(loadImage)).then(draw).catch(() => undefined)
    return () => { disposed = true }
  }, [w])
  return <button type="button" className="usum-control" style={box(x, y, w, 28)} disabled={disabled} onClick={onClick} aria-label={label}>
    <canvas ref={ref} aria-hidden="true" width={w} height={28} style={{ ...box(0, 0, w, 28), imageRendering: 'auto', filter: 'drop-shadow(3px 3px 0 #0006)' }} />
    <UsumText text={label} x={w / 2} y={2} color="#303828" outline={null} align="center" maxWidth={w - 20} />
  </button>
}

export const PARTY_INK = '#303828'
export function StatusPiece({ status, x, y, compact = false }: { status: string | null; x: number; y: number; compact?: boolean }) {
  if (!status || !['par', 'brn', 'psn', 'tox', 'slp', 'frz'].includes(status)) return null
  return <img alt={es.battle.status[status as keyof typeof es.battle.status] ?? status} data-usum-status={status}
    src={asset(`estados/${status}`)} style={box(x, y, compact ? 25 : 50, compact ? 10 : 20)} />
}

/** PS con ancho natural, incluso 999／999; Datos coloca el nivel en su cabecera con showLevel=false. */
export function ListHp({ hp, max, percentOnly, x, y, level, showLevel = true }: { hp: number; max: number; percentOnly?: boolean; x: number; y: number; level: number; showLevel?: boolean }) {
  const percent = Math.max(0, Math.min(100, max ? 100 * hp / max : 0))
  return <div data-usum-party-hp style={box(x, y, 100, showLevel ? 42 : 26)} aria-label={percentOnly ? `${hp}%` : `${hp}/${max}`}>
    {showLevel && <>
      <UsumText text="l" x={0} y={0} font="numeros" color={PARTY_INK} outline={null} />
      <UsumText text={String(level)} x={10} y={0} font="numeros" color={PARTY_INK} outline={null} />
    </>}
    <UsumText text={percentOnly ? `${hp}%` : `${hp}／${max}`} x={100} y={showLevel ? 16 : 0} font="numeros" color={PARTY_INK} outline={null} align="right" />
    {/* La misma barra que el HUD del combate (marco oscuro y relleno en dos tonos): la de la lista, con degradado horizontal y
        bordes blancos, se veía distinta y poco legible (Jose, 02/12/2026). */}
    <div data-usum-party-gauge style={box(10, showLevel ? 32 : 16, 90, 10)}><HpGauge percent={percent} x={0} y={0} /></div>
  </div>
}

/** Icono de categoría del atlas `categorias.png` (64 × 64): tres placas de 41 × 18 en x = 5, y = 1/21/41 (Estado, Físico, Especial). */
export function categoryIconStyle(category: 'Physical' | 'Special' | 'Status', x: number, y: number, width: number): CSSProperties {
  const scale = width / 41
  const row = { Status: 0, Physical: 1, Special: 2 }[category]
  return { ...box(x, y, width, Math.round(18 * scale * 10) / 10), imageRendering: 'pixelated',
    background: `url(${asset('interfaz/categorias')}) ${-5 * scale}px ${-(1 + 20 * row) * scale}px / ${64 * scale}px ${64 * scale}px no-repeat` }
}

export function InfoButton({ x, y, label, onClick }: { x: number; y: number; label: string; onClick: () => void }) {
  return <button type="button" className="usum-control" aria-label={label} style={box(x, y, 24, 24)} onClick={onClick}><Piece name="info" x={0} y={0} w={24} h={24} /></button>
}

export function useUsumDescriptions() { return useContext(BattleDescriptions) }
// Perfil del borde: la última columna/fila de `ventana-esquina.png` (contorno negro, filo dorado y bisel),
// prolongado por los cuatro lados para que el marco sea continuo y no solo las esquinas.
const WINDOW_EDGE = ['transparent 0 1px', '#000 1px 3px', '#a38b6a 3px 4px', '#4a4229ee 4px 5px', '#3e361dee 5px 6px',
  '#312920ee 6px 7px', '#271f16ee 7px 8px', '#241c14ee 8px 14px'].join(', ')

/** Ventana marrón de USUM de cualquier tamaño: esquinas del atlas, lados con el mismo perfil y relleno. */
export function WindowFrame({ width, height }: { width: number; height: number }) {
  const inner = { w: Math.max(width - 28, 0), h: Math.max(height - 28, 0) }
  return <>
    {(['bottom', 'top', 'right', 'left'] as const).map((to, i) => <span key={to} aria-hidden="true" data-usum-window-edge={to}
      style={{ ...(i < 2 ? box(14, i === 0 ? 0 : height - 14, inner.w, 14) : box(i === 2 ? 0 : width - 14, 14, 14, inner.h)), background: `linear-gradient(to ${to}, ${WINDOW_EDGE})` }} />)}
    <span aria-hidden="true" style={{ ...box(14, 14, inner.w, inner.h), background: `url(${asset('interfaz/ventana-relleno')})` }} />
    {['none', 'scaleX(-1)', 'scaleY(-1)', 'scale(-1,-1)'].map((flip, i) => <Piece key={flip} name="ventana-esquina" x={i % 2 ? width - 14 : 0} y={i > 1 ? height - 14 : 0} w={14} h={14} style={{ transform: flip }} />)}
  </>
}

export function InfoPopup({ title, subtitle, text, onClose }: { title: string; subtitle?: string; text: string; onClose: () => void }) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (usumTextWidth(next) > 288 && line) { lines.push(line); line = word } else line = next
  }
  if (line) lines.push(line)
  const closeRef = useRef(null as HTMLButtonElement | null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    return () => previous?.focus()
  }, [])
  // Como en USUM: tocar en cualquier sitio fuera del cuadro también lo cierra (la capa evita que el toque llegue debajo).
  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (!closeRef.current?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('click', outside, true)
    return () => document.removeEventListener('click', outside, true)
  }, [onClose])
  const head = subtitle ? 2 : 1
  const h = Math.min(230, 14 + 18 * (lines.length + head))
  return <div className="usum-popup-layer" data-usum-popup-layer onKeyDown={event => { if (event.key === 'Tab') event.preventDefault(); if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
    <button ref={closeRef} type="button" className="usum-control usum-popup" aria-label={`${title}. ${subtitle ? `${subtitle}. ` : ''}${text}. ${esArbol.closeDescription}`} onClick={onClose} style={{ ...box(6, 4, 308, h), overflowY: 'auto' }}>
      <WindowFrame width={308} height={h} />
      <UsumText text={title} x={10} y={5} color="#f0d870" maxWidth={288} />
      {subtitle && <UsumText text={subtitle} x={10} y={23} color="#a8e0ff" maxWidth={288} />}
      {lines.map((value, i) => <UsumText key={i} text={value} x={10} y={23 + (head - 1) * 18 + i * 18} maxWidth={288} />)}
    </button>
  </div>
}


export function HpGauge({ percent, x, y }: { percent: number; x: number; y: number }) {
  const [light, dark] = percent <= 20 ? ['#ff7a60', '#e02a20'] : percent <= 50 ? ['#ffe050', '#f0a010'] : ['#a6f048', '#4cc020']
  return <div style={{ ...box(x, y, 90, 10), background: '#101010', borderRadius: 3 }}>
    <Piece name="ps-fondo" x={2} y={2} w={86} h={6} />
    <div data-testid="usum-hp-fill" style={{ ...box(2, 2, Math.round(86 * percent / 100), 6), background: `linear-gradient(${light} 0 45%, ${dark} 45%)` }} />
  </div>
}

