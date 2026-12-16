/**
 * Maquetas del Daily Battle Tree (solo desarrollo: `maquetas.html?v=arbol-…`, fuera del build): combate de USUM con la interfaz y el
 * fondo sacados de la ROM (DEC-112, DEC-113), para que Jose las apruebe antes de programar las pantallas. Las imágenes salen de la caché
 * de `npm run gen:usum-ui` y `npm run gen:arbol-field` (no versionada): hay que generarlas antes de abrir la maqueta. Textos de ejemplo.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import sprites3d from '../generated/arbol/sprites3d.json'
import { arbolSpritePlacement } from '../ui/common/arbolSpritePlacement'
import { arbolPokemonSize } from '../ui/battle/usum/arbolSprites3d'

// Tablas de glifos de la caché (`gen:usum-font`, no versionada). Con `import.meta.glob` y no con `import`: en un clon limpio (CI) la caché no
// existe y un import estático rompería `tsc`; aquí solo queda vacío y la maqueta no se puede abrir, que es lo esperado sin la ROM.
type FontMeta = { cellWidth: number; cellHeight: number; glyphs: Record<string, Glyph> }
const FONT_META = import.meta.glob<FontMeta>('../../scripts/.cache/arbol/usum-font/*.json', { eager: true, import: 'default' })
const fontMeta = (name: string): FontMeta => FONT_META[`../../scripts/.cache/arbol/usum-font/${name}.json`] ?? { cellWidth: 0, cellHeight: 0, glyphs: {} }

const UI = '/scripts/.cache/arbol/usum-ui'
const FIELD = '/scripts/.cache/arbol/field'
const SPRITES_3D = '/scripts/.cache/arbol/sprites3d'
/** Luz del escenario de noche sobre rival y Pokémon: medida en el vídeo de referencia (los modelos salen a ~70 % de su brillo y algo
 * menos saturados). Provisional hasta renderizar los modelos 3D de la ROM con la luz de la escena. */
const NIGHT_LIGHT: CSSProperties = { filter: 'brightness(0.72) saturate(0.9)' }
const SCALE = 2
const FONTS = { general: { meta: fontMeta('general'), src: '/scripts/.cache/arbol/usum-font/general.png' }, combate: { meta: fontMeta('combate'), src: '/scripts/.cache/arbol/usum-font/combate.png' }, numeros: { meta: fontMeta('numeros'), src: '/scripts/.cache/arbol/usum-font/numeros.png' } }
type FontName = keyof typeof FONTS
type Glyph = { x: number; y: number; left: number; width: number; advance: number }

/** Ancho en píxeles de un texto con una fuente de la ROM. */
function textWidth(text: string, font: FontName) {
  const glyphs = FONTS[font].meta.glyphs as Record<string, Glyph>
  return [...text].reduce((sum, c) => sum + (glyphs[c]?.advance ?? 0), 0)
}

/**
 * Texto con una fuente de la ROM (DEC-114): máscaras que se rellenan con `color`. La general lleva contorno (cuatro sombras de 1 px,
 * como los botones de movimiento); las del HUD (combate y números) no: en el juego solo tienen una sombra suave abajo a la derecha.
 */
function UText({ text, x, y, font = 'general', color = '#fff', outline = font === 'general' ? '#1a1a1a' : null, align = 'left' }:
  { text: string; x: number; y: number; font?: FontName; color?: string; outline?: string | null; align?: 'left' | 'right' | 'center' }) {
  const { meta, src } = FONTS[font]
  const glyphs = meta.glyphs as Record<string, Glyph>
  const width = textWidth(text, font)
  const left = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x
  const shadow = outline ? `drop-shadow(1px 0 0 ${outline}) drop-shadow(-1px 0 0 ${outline}) drop-shadow(0 1px 0 ${outline}) drop-shadow(0 -1px 0 ${outline})`
    : 'drop-shadow(1px 1px 0 rgba(0, 0, 0, 0.45))'
  let pen = 0
  return (
    <div style={{ position: 'absolute', left, top: y, width, height: meta.cellHeight, filter: shadow }}>
      {[...text].map((c, i) => {
        const g = glyphs[c]
        if (!g) return null
        const at = `-${g.x}px -${g.y}px`
        // Ancho de la celda, no el de la tabla (CWDH): hay glifos con tinta fuera de ese ancho (la «o» perdía su columna derecha).
        const node = <div key={i} style={{ position: 'absolute', left: pen + g.left, top: 0, width: meta.cellWidth, height: meta.cellHeight,
          background: color,
          WebkitMaskImage: `url(${src})`, maskImage: `url(${src})`, WebkitMaskPosition: at, maskPosition: at, WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' }} />
        pen += g.advance
        return node
      })}
    </div>
  )
}


/** Colores de tipo de USUM (aproximados de las capturas del juego) para teñir los botones de movimiento. */
const TYPE_COLORS: Record<string, string> = {
  agua: '#3a8fe6', hada: '#f070b8', hielo: '#48d0d8', normal: '#a8a8a0', fuego: '#f0603a', planta: '#5cc048', siniestro: '#5a4a48',
  dragon: '#5a5ae0', tierra: '#c8a050', lucha: '#c84838', volador: '#88a0f0', psiquico: '#f05898', bicho: '#98b828', roca: '#b8a058',
  fantasma: '#6a58a8', acero: '#98a8b8', electrico: '#f0c828', veneno: '#a050b0',
}

const box = (x: number, y: number, w?: number, h?: number): CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h })

function Screen({ width, height, children, background = '#000' }: { width: number; height: number; children: ReactNode; background?: string }) {
  return (
    <div style={{ width: width * SCALE, height: height * SCALE, position: 'relative', overflow: 'hidden', background }}>
      <div style={{ width, height, position: 'relative', transform: `scale(${SCALE})`, transformOrigin: '0 0' }}>{children}</div>
    </div>
  )
}

/** Botón Atrás como lo compone `Common_BTN_LOW_000`: el color (`BackButton_Basic_00`) recortado con la forma de `BackButton_Basic_Alpha_00`
 * (la textura de color no trae transparencia), la misma forma en sombra 3 px abajo a la derecha y el icono del botón B en (29, 1). */
function BackButton({ x, y }: { x: number; y: number }) {
  const shape = `url(${UI}/a-0-6-7-3/BackButton_Basic_Alpha_00.png)`
  const masked = (extra: CSSProperties): CSSProperties => ({ WebkitMaskImage: shape, maskImage: shape, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', ...extra })
  return (
    <>
      <div style={{ ...box(x + 3, y + 3, 46, 32), ...masked({ background: 'rgba(0, 0, 0, 0.35)' }) }} />
      <div style={{ ...box(x, y, 46, 32), ...masked({ background: `url(${UI}/a-0-6-7-3/BackButton_Basic_00.png) 0 0 / 100% 100%` }) }} />
      <Img src={`${UI}/a-0-6-7-3/ButtonIcon_B.png`} x={x + 29} y={y + 1} w={16} h={16} />
    </>
  )
}

function Img({ src, x, y, w, h, style }: { src: string; x: number; y: number; w?: number; h?: number; style?: CSSProperties }) {
  return <img src={src} alt="" style={{ ...box(x, y, w, h), imageRendering: 'auto', ...style }} />
}

/** Mezcla dos colores `#rrggbb` (f = 0 → a, 1 → b). */
function mix(a: string, b: string, f: number) {
  const ca = [1, 3, 5].map((k) => parseInt(a.slice(k, k + 2), 16))
  const cb = [1, 3, 5].map((k) => parseInt(b.slice(k, k + 2), 16))
  return ca.map((v, k) => Math.round(v + (cb[k] - v) * f))
}

/**
 * Pieza gris de la interfaz teñida con el color del tipo como un mapa de degradado: el negro de la textura pasa al color oscurecido, el
 * gris medio al color y el blanco al color aclarado; el alfa se conserva. *Descartado:* multiplicar o superponer el color en CSS
 * (oscurecía las ondas de la textura y los botones salían apagados).
 */
function Tinted({ src, x, y, w, h, color }: { src: string; x: number; y: number; w: number; h: number; color: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const dark = mix(color, '#000000', 0.22)
      const mid = mix(color, color, 0)
      const light = mix(color, '#ffffff', 0.3)
      for (let p = 0; p < data.data.length; p += 4) {
        const l = (data.data[p] + data.data[p + 1] + data.data[p + 2]) / 765
        const [from, to, f] = l < 0.5 ? [dark, mid, l / 0.5] : [mid, light, (l - 0.5) / 0.5]
        for (let k = 0; k < 3; k++) data.data[p + k] = from[k] + (to[k] - from[k]) * f
      }
      ctx.putImageData(data, 0, 0)
      setUrl(canvas.toDataURL())
    }
    image.src = src
  }, [src, color])
  return url ? <img src={url} alt="" style={box(x, y, w, h)} /> : null
}

/**
 * Botón de movimiento como lo compone `Battle_PLT_LOW_002` (180 x 48): sombra (el fondo en negro al 35 %, 2 px a la derecha y 3 abajo),
 * el fondo `Battle_Button_BG_01a` teñido del tipo y, ENCIMA, el marco `Battle_Button_BG_01b` 2 px a la izquierda. El marco mide 32 px: su
 * material lo estira con escala 5,625 y traslación 2,3125 en U con la textura sujeta al borde, así que los 32 px del pico salen tal cual y
 * su última columna (las líneas de arriba y abajo) se alarga hasta el final; sus colores de vértice lo oscurecen hacia abajo (blanco a
 * 123, 112, 80). El color acaba donde empieza el marco.
 */
function MoveButtonFrame({ x, y, color }: { x: number; y: number; color: string }) {
  const [line, setLine] = useState<string>()
  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 180
      canvas.height = 48
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      ctx.drawImage(image, 31, 0, 1, 48, 32, 0, 148, 48)
      const shape = document.createElement('canvas')
      shape.width = 180
      shape.height = 48
      shape.getContext('2d')!.drawImage(canvas, 0, 0)
      ctx.globalCompositeOperation = 'multiply'
      const gradient = ctx.createLinearGradient(0, 0, 0, 48)
      gradient.addColorStop(0, '#ffffff')
      gradient.addColorStop(1, 'rgb(123, 112, 80)')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 180, 48)
      ctx.globalCompositeOperation = 'destination-in'  // el multiplicado pinta también lo transparente: se recorta con la forma
      ctx.drawImage(shape, 0, 0)
      setLine(canvas.toDataURL())
    }
    image.src = `${UI}/a-0-6-7-8/Battle_Button_BG_01b.png`
  }, [])
  const body = `url(${UI}/a-0-6-7-8/Battle_Button_BG_01a.png)`
  return (
    <>
      <div style={{ ...box(x + 2, y + 3, 180, 48), background: 'rgba(0, 0, 0, 0.35)', WebkitMaskImage: body, maskImage: body }} />
      <Tinted src={`${UI}/a-0-6-7-8/Battle_Button_BG_01a.png`} x={x} y={y} w={180} h={48} color={color} />
      {line && <img src={line} alt="" style={box(x - 2, y, 180, 48)} />}
    </>
  )
}

/** Barra de PS de USUM: marco oscuro de 90 x 10, fondo gris (`Battle_Hpgauge_00`) y relleno verde, amarillo o rojo. */
function HpBar({ x, y, percent }: { x: number; y: number; percent: number }) {
  const [light, dark] = percent > 50 ? ['#a6f048', '#4cc020'] : percent > 20 ? ['#ffe050', '#f0a010'] : ['#ff7a60', '#e02a20']
  return (
    <div style={box(x, y, 90, 10)}>
      <div style={{ ...box(0, 0, 90, 10), background: '#101010', borderRadius: 3 }} />
      <Img src={`${UI}/a-0-6-8-0/Battle_Hpgauge_00.png`} x={2} y={2} w={86} h={6} />
      <div style={{ ...box(2, 2, Math.round(86 * percent / 100), 6), background: `linear-gradient(${light} 0 45%, ${dark} 45%)` }} />
    </div>
  )
}

/** Pantalla superior: fondo renderizado, los dos Pokémon, el rival y las cajas de PS. */
function TopScreen() {
  return (
    <Screen width={400} height={240}>
      <Img src={`${FIELD}/t1.png`} x={0} y={0} w={400} h={240} />
      {/* Misma colocación que el campo real: entrenador retrasado y rival según su altura (Jose, 16/12/2026). */}
      <Img src={`${SPRITES_3D}/cintia-front.webp`} x={0} y={0} style={{ ...arbolSpritePlacement(sprites3d['cintia-front'], 'trainer', { field: 't1' }), ...NIGHT_LIGHT }} />
      <Img src={`${SPRITES_3D}/garchomp-front.webp`} x={0} y={0} style={{ ...arbolSpritePlacement(sprites3d['garchomp-front'], 'front', { size: arbolPokemonSize('garchomp') }), ...NIGHT_LIGHT }} />
      <Img src={`${SPRITES_3D}/incineroar-back.webp`} x={0} y={0} style={{ ...arbolSpritePlacement(sprites3d['incineroar-back'], 'back'), ...NIGHT_LIGHT }} />
      {/* Rival, arriba a la derecha (medidas de una captura del juego; piezas de Battle_MIN_UPP_000 y Battle_PLT_UPP_097: nombre en
          kujira_battle, sexo y nivel en num_font, «Lv.» en amarillo #e3c549) */}
      <Img src={`${UI}/a-0-6-8-0/Battle_HPBG_00.png`} x={272} y={9} w={128} h={20} />
      <UText text="Garchomp" x={268} y={-4} font="combate" />
      <UText text="F" x={348} y={0} font="numeros" color="#ff7ad0" />
      <UText text="l" x={357} y={0} font="numeros" color="#e3c549" />
      <UText text="50" x={368} y={-1} font="numeros" />
      <HpBar x={284} y={10} percent={72} />
      {/* Jugador, abajo a la izquierda (Battle_PLT_UPP_098) */}
      <Img src={`${UI}/a-0-6-8-0/Battle_HPBG_01.png`} x={0} y={214} w={120} h={26} />
      <UText text="Incineroar" x={1} y={203} font="combate" />
      <UText text="M" x={80} y={206} font="numeros" color="#4a9cff" />
      <UText text="l" x={89} y={207} font="numeros" color="#e3c549" />
      <UText text="50" x={100} y={206} font="numeros" />
      <HpBar x={2} y={219} percent={35} />
      <UText text="58／１７０" x={10} y={229} font="numeros" />
    </Screen>
  )
}

const MOVES = [
  { name: 'Lanzallamas', type: 'fuego', pp: '15/15' },
  { name: 'Lariat Oscuro', type: 'siniestro', pp: '10/10' },
  { name: 'Sorpresa', type: 'normal', pp: '10/10' },
  { name: 'Corpulencia', type: 'lucha', pp: '20/20' },
]

/** Pantalla inferior: elegir movimiento, con el botón Z a la izquierda (como la captura de SM de Bulbapedia). */
function MovesScreen({ z = true }: { z?: boolean }) {
  return (
    <Screen width={320} height={240} background="#0d3a3a">
      <div style={{ ...box(0, 0, 320, 240), background: 'radial-gradient(circle at 60% 55%, #1b6a66, #0a3134 70%)' }} />
      {z && <Img src={`${UI}/a-0-6-7-8/Grpfont_Battle_Zenryoku.png`} x={-4} y={11} w={134} h={218} />}
      {MOVES.map((move, i) => {
        const y = 20 + i * 52
        const color = TYPE_COLORS[move.type]
        return (
          <div key={move.name}>
            <MoveButtonFrame x={150} y={y} color={color} />
            <Img src={`${UI}/a-0-6-7-8/Common_Button_Info_00.png`} x={146} y={y - 6} w={20} h={20} />
            <UText text={move.name} x={168} y={y} font="general" />
            <Img src={`${UI}/tipos/${move.type}.png`} x={164} y={y + 24} w={50} h={20} />
            <UText text={`PP ${move.pp}`} x={226} y={y + 21} font="general" />
          </div>
        )
      })}
      <BackButton x={-4} y={206} />
    </Screen>
  )
}

export function ArbolBattleMock({ z = true }: { z?: boolean }) {
  // `?v=arbol-combate&mega` muestra el botón de megaevolución en vez del Z.
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 8 }}>
      <TopScreen />
      <MovesScreen z={z} />
    </div>
  )
}

const VS_ART = '/scripts/.cache/arbol/vs'

/** Caja de mensajes de combate (`Battle_PLT_UPP_004`): ventana de 400 x 46 abajo, alfa 230, con `BG_Msg` (esquina recortada a la izquierda,
 * reflejada a la derecha y el centro estirado) y dos líneas de texto a 15 px del borde. */
function MessageBox({ lines }: { lines: string[] }) {
  const piece = `${UI}/a-0-6-8-0/BG_Msg.png`
  return (
    <div style={{ ...box(0, 194, 400, 46), opacity: 230 / 255 }}>
      <Img src={piece} x={0} y={0} w={16} h={46} style={{ objectFit: 'cover', objectPosition: 'left' }} />
      <div style={{ ...box(16, 0, 368, 46), background: `url(${piece}) center / 100% 100%` }} />
      <Img src={piece} x={384} y={0} w={16} h={46} style={{ objectFit: 'cover', objectPosition: 'left', transform: 'scaleX(-1)' }} />
      {lines.map((line, i) => <UText key={i} text={line} x={15} y={lines.length === 1 ? 13 : 3 + i * 20} font="general" />)}
    </div>
  )
}

/** Fondo de rayos de la presentación del rival (reconstruido del vídeo de referencia: la ROM no lo trae como textura; es un efecto). */
const VS_RAYS: CSSProperties = {
  background: [
    'repeating-linear-gradient(-14deg, rgba(255,255,255,0) 0 9px, rgba(255,255,255,0.55) 9px 11px, rgba(255,255,255,0) 11px 23px)',
    'linear-gradient(-14deg, #f06a10 0%, #ffb21e 30%, #fff4c0 48%, #ffffff 52%, #ffd04a 66%, #f07a14 100%)',
  ].join(', '),
}

/** Intro del combate contra un rival del Árbol, en sus tres momentos (vídeo de referencia, 29/11/2026): silueta blanca, ilustración VS sobre
 * rayos con el mensaje de reto, y el círculo que se abre sobre la escena 3D con la entrenadora (antes va un fundido a negro con una Poké Ball). */
function IntroScreen({ phase, trainer = 'cintia', message }: { phase: 'silueta' | 'reto' | 'ball' | 'circulo'; trainer?: string; message: string }) {
  return (
    <Screen width={400} height={240} background="#000">
      {phase === 'silueta' && <Img src={`${VS_ART}/${trainer}.png`} x={0} y={0} w={400} h={240} style={{ filter: 'brightness(0) invert(1)' }} />}
      {phase === 'reto' && (
        <>
          <div style={{ ...box(0, 0, 400, 240), ...VS_RAYS }} />
          <Img src={`${VS_ART}/${trainer}.png`} x={0} y={0} w={400} h={240}
            style={{ filter: 'drop-shadow(2px 0 0 #3fb6ff) drop-shadow(-2px 0 0 #3fb6ff) drop-shadow(0 2px 0 #3fb6ff) drop-shadow(0 -2px 0 #3fb6ff)' }} />
          <MessageBox lines={[message]} />
        </>
      )}
      {/* Fundido a negro con una Poké Ball girando en el centro (en el juego es un efecto 3D; aquí, el icono de Poké Ball de la ROM). */}
      {phase === 'ball' && <Img src={`${UI}/a-0-6-8-0/Battle_IcnBall_00.png`} x={188} y={108} w={24} h={24} style={{ transform: 'rotate(-25deg)' }} />}
      {/* `Battle_intro_00` (círculo blanco de 110 px) es la máscara del iris que se abre sobre la escena 3D. */}
      {phase === 'circulo' && (
        <div style={{ ...box(0, 0, 400, 240), WebkitMaskImage: `url(${UI}/a-0-6-7-2/Battle_intro_00.png)`, maskImage: `url(${UI}/a-0-6-7-2/Battle_intro_00.png)`,
          WebkitMaskSize: '200px 200px', maskSize: '200px 200px', WebkitMaskPosition: 'center', maskPosition: 'center', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' }}>
          <Img src={`${FIELD}/t1.png`} x={0} y={0} w={400} h={240} />
          <Img src={`${SPRITES_3D}/${trainer}-front.webp`} x={95} y={10} w={210} h={210} style={NIGHT_LIGHT} />
        </div>
      )}
    </Screen>
  )
}

export function ArbolIntroMock() {
  // Texto del juego (a/0/3/6, fichero 17, línea 9): «¡{clase} {nombre} te desafía!». Clase de los rivales del Árbol en el fichero 111
  // (Cintia: «Entrenadora»; Rojo y Azul: «Campeón Legendario») y nombre en el 104.
  const message = '¡Entrenadora Cintia te desafía!'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 8 }}>
      <IntroScreen phase="silueta" message={message} />
      <IntroScreen phase="reto" message={message} />
      <IntroScreen phase="ball" message={message} />
      <IntroScreen phase="circulo" message={message} />
    </div>
  )
}

/**
 * Iris con forma de Poké Ball, como la transición del juego (vídeo de referencia): se ve el contenido dentro de un círculo de diámetro
 * `size` (centrado), cruzado por la franja negra y con el anillo del botón, todo girado `rotate` grados; fuera, negro.
 */
function PokeIris({ size, rotate, children }: { size: number; rotate: number; children: ReactNode }) {
  const r = size / 2
  return (
    <div style={box(0, 0, 400, 240)}>
      {children}
      <svg width={400} height={240} style={{ position: 'absolute', left: 0, top: 0 }}>
        <defs>
          <mask id="pokeiris">
            <rect width={400} height={240} fill="#fff" />
            <circle cx={200} cy={120} r={Math.max(r, 0)} fill="#000" />
          </mask>
          <clipPath id="pokeiris-clip"><circle cx={200} cy={120} r={Math.max(r, 0)} /></clipPath>
        </defs>
        <rect width={400} height={240} fill="#000" mask="url(#pokeiris)" />
        <g clipPath="url(#pokeiris-clip)" transform={`rotate(${rotate} 200 120)`}>
          <rect x={200 - r - 2} y={120 - r * 0.09} width={size + 4} height={r * 0.18} fill="#000" />
          <circle cx={200} cy={120} r={r * 0.27} fill="none" stroke="#000" strokeWidth={r * 0.12} />
        </g>
      </svg>
    </div>
  )
}

/**
 * Intro animada (en bucle): silueta blanca → ilustración VS sobre rayos que corren, con el mensaje → la silueta de Poké Ball se cierra sobre
 * la ilustración girando → negro → la misma silueta se abre sobre la escena con la entrenadora, con el mensaje de envío. Tiempos aproximados del vídeo de referencia (29/11/2026).
 */
// a/0/3/6, fichero 17, línea 16: «¡{clase} {nombre} saca a {Pokémon}!».
const SEND_OUT = '¡Entrenadora Cintia saca a Spiritomb!'

const INTRO_STEPS = [
  { phase: 'silueta', ms: 700 },
  { phase: 'reto', ms: 2400 },
  { phase: 'cierre', ms: 700 },
  { phase: 'negro', ms: 350 },
  { phase: 'apertura', ms: 900 },
  { phase: 'escena', ms: 1500 },
] as const

export function ArbolIntroAnimatedMock() {
  const [step, setStep] = useState(0)
  const [started, setStarted] = useState(() => performance.now())
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    let frame = 0
    const tick = () => {
      const t = performance.now()
      setNow(t)
      if (t - started > INTRO_STEPS[step].ms) { setStep((step + 1) % INTRO_STEPS.length); setStarted(t) }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [step, started])
  const { phase, ms } = INTRO_STEPS[step]
  const p = Math.min(1, (now - started) / ms)
  const trainer = 'cintia'
  const message = '¡Entrenadora Cintia te desafía!'
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}>
      <Screen width={400} height={240} background="#000">
        {phase === 'silueta' && (
          <Img src={`${VS_ART}/${trainer}.png`} x={0} y={0} w={400} h={240}
            style={{ filter: 'brightness(0) invert(1)', opacity: Math.min(1, p * 3), transform: `scale(${1.08 - 0.08 * p})` }} />
        )}
        {phase === 'reto' && (
          <>
            {/* Los rayos corren en diagonal todo el rato. */}
            <div style={{ ...box(0, 0, 400, 240), ...VS_RAYS, backgroundPosition: `${-now * 0.25 % 400}px 0, 0 0` }} />
            <div style={{ ...box(0, 0, 400, 240), background: '#fff', opacity: Math.max(0, 1 - p * 6) }} />
            <Img src={`${VS_ART}/${trainer}.png`} x={Math.round(40 * Math.max(0, 1 - p * 4))} y={0} w={400} h={240}
              style={{ filter: 'drop-shadow(2px 0 0 #3fb6ff) drop-shadow(-2px 0 0 #3fb6ff) drop-shadow(0 2px 0 #3fb6ff) drop-shadow(0 -2px 0 #3fb6ff)' }} />
            {p > 0.18 && <MessageBox lines={[message.slice(0, Math.ceil(message.length * Math.min(1, (p - 0.18) / 0.3)))]} />}
          </>
        )}
        {phase === 'cierre' && (
          <PokeIris size={Math.round(480 * (1 - p) ** 1.4)} rotate={-20 + 40 * p}>
            <div style={{ ...box(0, 0, 400, 240), ...VS_RAYS }} />
            <Img src={`${VS_ART}/${trainer}.png`} x={0} y={0} w={400} h={240} />
          </PokeIris>
        )}
        {(phase === 'apertura' || phase === 'escena') && (() => {
          const scene = (
            <>
              <Img src={`${FIELD}/t1.png`} x={0} y={0} w={400} h={240} />
              <Img src={`${SPRITES_3D}/${trainer}-front.webp`} x={95} y={10} w={210} h={210} style={NIGHT_LIGHT} />
              {(phase === 'escena' || p > 0.4) && <MessageBox lines={[SEND_OUT]} />}
            </>
          )
          // Al abrirse, la franja y el anillo crecen hasta salir de la pantalla (vídeo de referencia); después, la escena sin máscara.
          return phase === 'escena' ? scene : <PokeIris size={Math.round(20 + 2200 * p ** 2.2)} rotate={25 - 25 * p}>{scene}</PokeIris>
        })()}
      </Screen>
    </div>
  )
}

// ── Hoy del Árbol ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Misma estructura que el Hoy del PWT (rival del día y su equipo, tu equipo con fichas, botones de combate), con la piel del Árbol: ventana
// paneles verdes lisos (la ventana de madera del menú del Árbol se descartó), iconos de tipo de USUM y sprites 3D de la ROM.

type Card = { id: string; name: string; types: string[]; item: string; ability: string; stats: number[]; moves: [string, string, string, string, string][] }
// [nombre, tipo, categoría, potencia, precisión]
const TEAM: Card[] = [
  { id: 'incineroar', name: 'Incineroar', types: ['fuego', 'siniestro'], item: 'Baya Zidra', ability: 'Mar Llamas', stats: [170, 135, 110, 100, 110, 80],
    moves: [['Lanzallamas', 'fuego', 'Especial', '90', '100'], ['Lariat Oscuro', 'siniestro', 'Físico', '85', '100'], ['Sorpresa', 'normal', 'Físico', '40', '100'], ['Corpulencia', 'lucha', 'Estado', '—', '—']] },
  { id: 'magnezone', name: 'Magnezone', types: ['electrico', 'acero'], item: 'Gafas Elegidas', ability: 'Robustez', stats: [145, 90, 135, 150, 110, 80],
    moves: [['Rayo', 'electrico', 'Especial', '90', '100'], ['Foco Resplandor', 'acero', 'Especial', '80', '100'], ['Poder Oculto', 'fuego', 'Especial', '60', '100'], ['Voltiocambio', 'electrico', 'Especial', '70', '100']] },
  { id: 'metagross', name: 'Metagross', types: ['acero', 'psiquico'], item: 'Metagrossita', ability: 'Cuerpo Puro', stats: [155, 155, 150, 115, 110, 90],
    moves: [['Puño Meteoro', 'acero', 'Físico', '90', '90'], ['Cabezazo Zen', 'psiquico', 'Físico', '80', '90'], ['Terremoto', 'tierra', 'Físico', '100', '100'], ['Puño Hielo', 'hielo', 'Físico', '75', '100']] },
  { id: 'gyarados', name: 'Gyarados', types: ['agua', 'volador'], item: 'Restos', ability: 'Intimidación', stats: [170, 145, 99, 80, 120, 101],
    moves: [['Cascada', 'agua', 'Físico', '80', '100'], ['Danza Dragón', 'dragon', 'Estado', '—', '—'], ['Bote', 'volador', 'Físico', '85', '85'], ['Sustituto', 'normal', 'Estado', '—', '—']] },
  { id: 'primarina', name: 'Primarina', types: ['agua', 'hada'], item: 'Gafas Elegidas', ability: 'Voz Fluida', stats: [155, 94, 94, 146, 136, 80],
    moves: [['Hidroariete', 'agua', 'Especial', '90', '100'], ['Fuerza Lunar', 'hada', 'Especial', '95', '100'], ['Rayo Hielo', 'hielo', 'Especial', '90', '100'], ['Energibola', 'planta', 'Especial', '90', '100']] },
  { id: 'decidueye', name: 'Decidueye', types: ['planta', 'fantasma'], item: 'Cinta Elegida', ability: 'Espesura', stats: [153, 127, 95, 120, 120, 90],
    moves: [['Puntada Sombría', 'fantasma', 'Físico', '80', '100'], ['Hoja Aguda', 'planta', 'Físico', '90', '100'], ['Ataque Rápido', 'normal', 'Físico', '40', '100'], ['Pájaro Osado', 'volador', 'Físico', '120', '100']] },
]
const RIVAL_TEAM = ['spiritomb', 'lucario', 'milotic', 'togekiss', 'garchomp', 'roserade']
// Sets de Cintia en el Árbol (data/arbol/trainers.json), ya en castellano para la maqueta.
const RIVAL_CARDS: Card[] = [
  { id: 'spiritomb', name: 'Spiritomb', types: ['fantasma', 'siniestro'], item: 'Restos', ability: 'Presión', stats: [157, 112, 128, 112, 159, 55],
    moves: [['Fuego Fatuo', 'fuego', 'Estado', '—', '85'], ['Sombra Vil', 'fantasma', 'Físico', '40', '100'], ['Contoneo', 'normal', 'Estado', '—', '85'], ['Más Psique', 'normal', 'Estado', '—', '—']] },
  { id: 'lucario', name: 'Lucario', types: ['lucha', 'acero'], item: 'Lucarionita', ability: 'Impasible', stats: [145, 162, 90, 135, 90, 142],
    moves: [['A Bocajarro', 'lucha', 'Físico', '120', '100'], ['Avalancha', 'roca', 'Físico', '75', '90'], ['Patada Ígnea', 'fuego', 'Físico', '85', '90'], ['Puño Bala', 'acero', 'Físico', '40', '100']] },
  { id: 'milotic', name: 'Milotic', types: ['agua'], item: 'Lupa', ability: 'Escama Especial', stats: [170, 80, 99, 152, 145, 101],
    moves: [['Hidrobomba', 'agua', 'Especial', '110', '80'], ['Ventisca', 'hielo', 'Especial', '110', '70'], ['Manto Espejo', 'psiquico', 'Especial', '—', '100'], ['Recuperación', 'normal', 'Estado', '—', '—']] },
  { id: 'togekiss', name: 'Togekiss', types: ['hada', 'volador'], item: 'Roca del Rey', ability: 'Entusiasmo', stats: [160, 70, 115, 140, 135, 100],
    moves: [['Hierba Lazo', 'planta', 'Especial', '—', '100'], ['Onda Trueno', 'electrico', 'Estado', '—', '90'], ['Tajo Aéreo', 'volador', 'Especial', '75', '95'], ['Bola Sombra', 'fantasma', 'Especial', '80', '100']] },
  { id: 'garchomp', name: 'Garchomp', types: ['dragon', 'tierra'], item: 'Garchompita', ability: 'Velo Arena', stats: [183, 182, 115, 100, 105, 122],
    moves: [['Tormenta Arena', 'roca', 'Estado', '—', '—'], ['Roca Afilada', 'roca', 'Físico', '100', '80'], ['Terremoto', 'tierra', 'Físico', '100', '100'], ['Garra Dragón', 'dragon', 'Físico', '80', '100']] },
  { id: 'roserade', name: 'Roserade', types: ['planta', 'veneno'], item: 'Venostal Z', ability: 'Experto', stats: [135, 90, 75, 177, 125, 110],
    moves: [['Somnífero', 'planta', 'Estado', '—', '75'], ['Lluevehojas', 'planta', 'Especial', '130', '90'], ['Bomba Lodo', 'veneno', 'Especial', '90', '100'], ['Poder Oculto', 'fuego', 'Especial', '60', '100']] },
]
const RIVAL_NAMES: Record<string, string> = { spiritomb: 'Spiritomb', lucario: 'Lucario', milotic: 'Milotic', togekiss: 'Togekiss', garchomp: 'Garchomp', roserade: 'Roserade' }
// Caja de cada sprite en el lienzo de 384 px (unión de sus fotogramas): para encajarlo en tarjetas sin depender del margen del render.
const SPRITE_BOX: Record<string, [number, number, number, number]> = {"spiritomb": [87, 112, 292, 323], "lucario": [152, 148, 235, 309], "milotic": [50, 6, 374, 318], "togekiss": [98, 105, 341, 256], "garchomp": [32, 63, 326, 343], "roserade": [150, 199, 230, 308], "incineroar": [34, 88, 340, 318], "magnezone": [5, 64, 328, 304], "metagross": [4, 118, 363, 326], "gyarados": [89, 22, 322, 216], "primarina": [149, 108, 284, 325], "decidueye": [130, 82, 260, 327]}

function FitSprite({ id, w, h }: { id: string; w: number; h: number }) {
  const [x0, y0, x1, y1] = SPRITE_BOX[id]
  const scale = Math.min(w / (x1 - x0), h / (y1 - y0))
  const left = (w - (x1 - x0) * scale) / 2 - x0 * scale
  const top = h - (y1 - y0) * scale - y0 * scale
  return (
    <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden', flexShrink: 0 }}>
      <img src={`${SPRITES_3D}/${id}-front.webp`} alt="" style={{ position: 'absolute', left, top, width: 384 * scale, height: 384 * scale, maxWidth: 'none' }} />
    </div>
  )
}

const STAT_LABELS = ['PS', 'Ataque', 'Defensa', 'At. Esp.', 'Def. Esp.', 'Velocidad']

const TREE = {
  bg: '#13221a', panel: '#1d3326', panelLine: '#3d6a45', wood: '#7a5530', text: '#f1ead8', muted: '#a9b89f', accent: '#e9c46a',
} as const

function TreeHeading({ children }: { children: ReactNode }) {
  return <div style={{ color: TREE.accent, fontFamily: 'inherit', fontSize: 18, letterSpacing: 0.5, margin: '0 0 8px', borderLeft: `4px solid ${TREE.accent}`, paddingLeft: 8 }}>{children}</div>
}

function TypeIcon({ type }: { type: string }) {
  return <img src={`${UI}/tipos/${type}.png`} alt={type} width={50} height={20} style={{ imageRendering: 'auto' }} />
}

function TeamCard({ card, pickable = true }: { card: Card; pickable?: boolean }) {
  return (
    <div style={{ background: TREE.panel, border: `2px solid ${TREE.panelLine}`, borderRadius: 10, padding: 10, color: TREE.text, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <FitSprite id={card.id} w={72} h={72} />
        <div>
          <div style={{ fontSize: 18 }}>{card.name}</div>
          <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>{card.types.map(t => <TypeIcon key={t} type={t} />)}</div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', fontSize: 12, color: TREE.muted }}>
        <span>Objeto: <b style={{ color: TREE.text, fontWeight: 400 }}>{card.item}</b></span>
        <span>Habilidad: <b style={{ color: TREE.text, fontWeight: 400 }}>{card.ability}</b></span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 3 }}>
        {card.stats.map((value, i) => (
          <div key={i} style={{ background: '#0f1a14', borderRadius: 4, padding: '2px 6px' }}>
            <div style={{ fontSize: 10, color: TREE.muted }}>{STAT_LABELS[i]}</div>
            <div style={{ fontSize: 16 }}>{value}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {card.moves.map(([name, type, category, power, accuracy]) => (
          <div key={name} style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', gap: 4, background: '#0f1a14', borderRadius: 4,
            borderLeft: `4px solid ${TYPE_COLORS[type]}`, padding: '3px 6px' }}>
            <span style={{ fontSize: 14 }}>{name}</span>
            <TypeIcon type={type} />
            <span style={{ fontSize: 11, color: TREE.muted, gridColumn: '1 / 3' }}>{category} · Pot. {power} · Prec. {accuracy}</span>
          </div>
        ))}
      </div>
      {pickable && <button style={{ marginTop: 2, background: 'transparent', color: TREE.text, border: `2px solid ${TREE.text}`, borderRadius: 8, padding: '6px 0', font: 'inherit' }}>Sacar primero</button>}
    </div>
  )
}

export function ArbolTodayMock() {
  // `?abierto` muestra el equipo rival desplegado (para la captura); en la app es el conmutador «Ver movimientos y objetos del rival» del PWT.
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has('abierto'))
  return (
    <div style={{ background: TREE.bg, minHeight: '100vh', padding: 16, boxSizing: 'border-box', color: TREE.text, fontFamily: "'Pixelify Sans', system-ui, sans-serif", width: '100%' }}>
      <section style={{ marginBottom: 20 }}>
        <TreeHeading>Tu rival de hoy</TreeHeading>
        {/* Panel liso: la ventana de madera del menú del Árbol (`BattleTree_WIN_000`) estirada quedaba mal (Jose, 30/11/2026). */}
        <div style={{ background: TREE.panel, border: `2px solid ${TREE.panelLine}`, borderRadius: 10, padding: 12, color: TREE.text,
          display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ width: 150, height: 120, overflow: 'hidden', borderRadius: 6, background: '#f6c25a', flexShrink: 0 }}>
            <img src={`${VS_ART}/cintia.png`} alt="Cintia" style={{ width: 300, height: 180, margin: '-8px 0 0 -78px', maxWidth: 'none' }} />
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <div style={{ fontSize: 26 }}>Cintia</div>
            <div style={{ fontSize: 14, color: TREE.muted }}>Entrenadora · Árbol de Combate</div>
            <div style={{ fontSize: 13, marginTop: 6, color: TREE.muted }}>Victorias de jugadores: 0/0</div>
          </div>
        </div>
        <div style={{ margin: '10px 0 6px', color: TREE.muted, fontSize: 13 }}>Equipo rival</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(140px, calc((100% - 40px) / 6)), 1fr))', gap: 8 }}>
          {RIVAL_TEAM.map(id => (
            <div key={id} style={{ background: TREE.panel, border: `2px solid ${TREE.panelLine}`, borderRadius: 10, height: 120, position: 'relative', overflow: 'hidden', display: 'flex', justifyContent: 'center' }}>
              <div style={{ marginTop: 8 }}><FitSprite id={id} w={120} h={86} /></div>
              <div style={{ position: 'absolute', bottom: 6, width: '100%', textAlign: 'center', fontSize: 13, color: TREE.muted }}>{RIVAL_NAMES[id]}</div>
            </div>
          ))}
        </div>
        <button aria-expanded={open} onClick={() => setOpen(!open)} style={{ marginTop: 10, background: 'transparent', color: TREE.text,
          border: `2px solid ${TREE.panelLine}`, borderRadius: 8, padding: '6px 14px', font: 'inherit' }}>
          {open ? 'Ocultar movimientos y objetos del rival' : 'Ver movimientos y objetos del rival'}
        </button>
        {open && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(300px, calc((100% - 20px) / 3)), 1fr))', gap: 10, marginTop: 10 }}>
            {RIVAL_CARDS.map(card => <TeamCard key={card.id} card={card} pickable={false} />)}
          </div>
        )}
      </section>
      <section>
        <TreeHeading>Tu equipo</TreeHeading>
        <div style={{ color: TREE.muted, fontSize: 13, marginBottom: 8 }}>Elige con quién empiezas el combate.</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(300px, calc((100% - 20px) / 3)), 1fr))', gap: 10 }}>
          {TEAM.map(card => <TeamCard key={card.id} card={card} />)}
        </div>
      </section>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10, marginTop: 18 }}>
        <button style={{ background: '#2f6b3a', color: '#fff', border: `2px solid ${TREE.accent}`, borderRadius: 10, padding: '12px 0', font: 'inherit', fontSize: 20 }}>COMBATE OFICIAL</button>
        <button style={{ background: 'transparent', color: TREE.muted, border: `2px solid ${TREE.panelLine}`, borderRadius: 10, padding: '12px 0', font: 'inherit', fontSize: 20 }}>PRÁCTICA</button>
      </div>
    </div>
  )
}

// ── Cambio de Pokémon y datos (BattlePokeList_MIN_LOW_000, a/0/7/9 entrada 0; medidas del informe de Codex, 30/11/2026) ───────────
const PL = `${UI}/a-0-7-9-0`
const ICON_INDEX: Record<string, number> = { incineroar: 727, magnezone: 462, metagross: 376, gyarados: 130, primarina: 730, decidueye: 724 }
const INK = '#2a2a2a'

/** Icono de Showdown (hoja de 40 × 30 en 12 columnas, `public/ui/usum/pokemonicons-sheet.png`) centrado en (cx, cy). */
function PokeIcon({ id, cx, cy }: { id: string; cx: number; cy: number }) {
  const i = ICON_INDEX[id]
  return <div style={{ ...box(cx - 20, cy - 15, 40, 30), background: `url(/ui/usum/pokemonicons-sheet.png) -${(i % 12) * 40}px -${Math.floor(i / 12) * 30}px` }} />
}

/** Selector circular detrás del icono elegido (`FieldStatus_Button_00/01a/00a`: cuarto de círculo reflejado a círculo, degradado y borde). */
function IconSelector({ cx, cy }: { cx: number; cy: number }) {
  return (
    <>
      <div style={{ ...box(cx - 20, cy - 20, 44, 44), borderRadius: '50%', background: 'rgba(0,0,0,0.35)', transform: 'translate(2px, 2px)' }} />
      <div style={{ ...box(cx - 22, cy - 22, 44, 44), borderRadius: '50%', background: 'linear-gradient(#8cf04a, #22d8c8)', boxShadow: 'inset 0 0 0 2px #fff' }} />
    </>
  )
}

/** Barra de PS de la lista (`Common_GAG_000`): fondo `Battle_Hpgauge_00` (86 × 6), relleno con el degradado horizontal de los colores de
 * vértice (184,255,55 → 0,255,31) sombreado por la misma textura (banda clara arriba), marco blanco de 90 × 10 hecho con el extremo
 * `Battle_Hpgauge_01` (8 × 10) a ambos lados y los PS debajo, alineados a la derecha (`Null_Text`). */
function ListHp({ cx, cy, hp, max, width = 90, numbers = 'debajo' }: { cx: number; cy: number; hp: number; max: number; width?: number; numbers?: 'debajo' | 'izquierda' }) {
  const x = cx - width / 2, y = cy - 5
  const fill = Math.round((width - 4) * hp / max)
  return (
    <>
      <Img src={`${PL}/Battle_Hpgauge_00.png`} x={x + 2} y={y + 2} w={width - 4} h={6} />
      <div style={{ ...box(x + 2, y + 2, fill, 6), background: 'linear-gradient(rgba(255,255,255,0.45) 0 2px, rgba(0,0,0,0) 2px 4px, rgba(0,0,0,0.12) 4px), linear-gradient(90deg, rgb(184,255,55), rgb(0,255,31))' }} />
      <Img src={`${PL}/Battle_Hpgauge_01.png`} x={x} y={y} w={8} h={10} />
      <Img src={`${PL}/Battle_Hpgauge_01.png`} x={x + width - 8} y={y} w={8} h={10} style={{ transform: 'scaleX(-1)' }} />
      <div style={{ ...box(x + 8, y, width - 16, 1), background: '#fff' }} />
      <div style={{ ...box(x + 8, y + 9, width - 16, 1), background: '#fff' }} />
      {numbers === 'debajo'
        ? <UText text={`${hp}／${max}`} x={x + width} y={y + 10} font="numeros" align="right" />
        : <UText text={`${hp}／${max}`} x={x - 4} y={y - 1} font="numeros" align="right" />}
    </>
  )
}

/** Botón de información (`Common_BTN_LOW_002`): `Common_Button_Info_00` 24 × 24 con su sombra negra (alfa 100) 3 px abajo a la derecha. */
function InfoButton({ cx, cy }: { cx: number; cy: number }) {
  return (
    <>
      <Img src={`${PL}/Common_Button_Info_00.png`} x={cx - 12 + 3} y={cy - 12 + 3} w={24} h={24} style={{ filter: 'brightness(0)', opacity: 100 / 255 }} />
      <Img src={`${PL}/Common_Button_Info_00.png`} x={cx - 12} y={cy - 12} w={24} h={24} />
    </>
  )
}

/** Ventana de mensaje (`Common_MSG_LOW_000`): esquina `Window_Basic_00` (14 × 14) a 9 cortes con el relleno `Window_Basic_01`, texto blanco.
 * Es la que sale al pulsar la «i» de la habilidad o del objeto, con su descripción. */
function InfoPopup({ title, lines }: { title: string; lines: string[] }) {
  const w = 308, h = 14 + 18 * (lines.length + 1)
  // `Window_Basic_00` es solo la esquina superior izquierda: se refleja a las otras tres y el resto se rellena con `Window_Basic_01`.
  const corner = (flip: string, x: number, y: number) => <Img src={`${PL}/Window_Basic_00.png`} x={x} y={y} w={14} h={14} style={{ transform: flip }} />
  return (
    <div style={box(6, 4, w, h)}>
      <div style={{ ...box(14, 0, w - 28, h), background: `url(${PL}/Window_Basic_01.png)` }} />
      <div style={{ ...box(0, 14, 14, h - 28), background: `url(${PL}/Window_Basic_01.png)` }} />
      <div style={{ ...box(w - 14, 14, 14, h - 28), background: `url(${PL}/Window_Basic_01.png)` }} />
      {corner('none', 0, 0)}{corner('scaleX(-1)', w - 14, 0)}{corner('scaleY(-1)', 0, h - 14)}{corner('scale(-1, -1)', w - 14, h - 14)}
      <UText text={title} x={10} y={5} font="general" color="#f0d870" />
      {lines.map((line, i) => <UText key={i} text={line} x={10} y={5 + 18 * (i + 1)} font="general" />)}
    </div>
  )
}

/** Barra de experiencia (`Common_GAG_001`): marco 90 × 8 (`Battle_Hpgauge_04`) y relleno de 2 px azul → cian. */
function ListExp({ cx, cy, percent, width = 90 }: { cx: number; cy: number; percent: number; width?: number }) {
  const x = cx - width / 2, y = cy - 4
  return (
    <>
      <div style={{ ...box(x, y, width, 8), borderStyle: 'solid', borderWidth: '0 3px', borderImage: `url(${PL}/Battle_Hpgauge_04.png) 0 3 fill / 0 3px` }} />
      <div style={{ ...box(x + 1, y + 3, Math.round((width - 2) * percent / 100), 2), background: 'linear-gradient(90deg, rgb(0,148,255), rgb(84,255,255))' }} />
    </>
  )
}

/** Botón de acción (`PokeList_BTN_LOW_000`): ventana con los extremos `SelectButton_Basic_White_00/02` (16 × 28) y el centro liso, sombra
 * negra al 35 % 3 px abajo a la derecha y texto centrado. */
function ListButton({ x, y, w, label }: { x: number; y: number; w: number; label: string }) {
  const body = (dx: number, dy: number, shadow: boolean) => (
    <div style={{ ...box(x + dx, y + dy, w, 28), filter: shadow ? 'brightness(0)' : undefined, opacity: shadow ? 0.35 : 1 }}>
      <img src={`${PL}/SelectButton_Basic_White_00.png`} alt="" style={{ position: 'absolute', left: 0, top: 0, width: 16, height: 28 }} />
      {/* Centro: la última columna del extremo estirada (como hace el material al ajustar la ventana al ancho). */}
      <div style={{ position: 'absolute', left: 16, top: 0, width: w - 32, height: 28, overflow: 'hidden' }}>
        <img src={`${PL}/SelectButton_Basic_White_00.png`} alt="" style={{ position: 'absolute', left: -15, top: 0, width: 16, height: 28, transformOrigin: '15px 0', transform: `scaleX(${w - 32})` }} />
      </div>
      <img src={`${PL}/SelectButton_Basic_White_02.png`} alt="" style={{ position: 'absolute', right: 0, top: 0, width: 16, height: 28 }} />
    </div>
  )
  return (
    <>
      {body(3, 3, true)}
      {body(0, 0, false)}
      <UText text={label} x={x + w / 2} y={y + 4} font="general" color={INK} outline={null} align="center" />
    </>
  )
}

function SwitchScreen({ page, active = 0, popup }: { page: 0 | 1; active?: number; popup?: 'habilidad' | 'objeto' }) {
  const card = TEAM[active]
  const hp = [card.stats[0], 93, card.stats[0], 37, card.stats[0], 0]
  const percent = (i: number) => 100 * hp[i] / TEAM[i].stats[0]
  return (
    <Screen width={320} height={240} background="#d8f070">
      {page === 0
        ? <Img src={`${PL}/FieldStatus_BG_06.png`} x={0} y={0} w={320} h={240} />
        : <Img src={`${PL}/FieldStatus_BG_05.png`} x={-96} y={0} w={512} h={240} />}
      {/* Columna de iconos del equipo: anclajes C(20, 18 + 32 i). */}
      <IconSelector cx={20} cy={18 + 32 * active} />
      {TEAM.map((m, i) => <div key={m.id} style={{ opacity: percent(i) === 0 ? 0.45 : 1 }}><PokeIcon id={m.id} cx={20} cy={18 + 32 * i} /></div>)}
      {/* El nombre va sobre la pestaña verde oscura del fondo: blanco con contorno. */}
      <UText text={card.name} x={46} y={3} font="general" />
      <Img src={`${PL}/Icon_Gender_M.png`} x={146} y={7} w={12} h={12} />
      {card.types.map((t, i) => <Img key={t} src={`${UI}/tipos/${t}.png`} x={45 + 47 * i} y={24} w={50} h={20} />)}
      {page === 0 ? (
        <>
          <UText text="l" x={212} y={7} font="numeros" color="#e3c549" />
          <UText text="50" x={222} y={6} font="numeros" color={INK} />
          {/* En esta página la barra de experiencia va justo debajo: los PS se ponen a la izquierda de la barra. */}
          <ListHp cx={271} cy={25} hp={hp[active]} max={card.stats[0]} numbers="izquierda" />
          <ListExp cx={271} cy={41} percent={40} />
          {card.moves.map(([name, type], i) => (
            <div key={name}>
              <Img src={`${UI}/tipos/${type}.png`} x={45} y={47 + 20 * i} w={50} h={20} />
              <UText text={name} x={97} y={47 + 20 * i} font="general" color={INK} outline={null} />
            </div>
          ))}
          <Img src={`${PL}/Icon_Item.png`} x={78} y={127} w={20} h={20} />
          <UText text={card.item} x={97} y={127} font="general" color={INK} outline={null} />
          {/* Rótulos provisionales: el BFLYT no trae el texto de las acciones. */}
          <ListButton x={57} y={167} w={252} label="Cambiar" />
          <ListButton x={57} y={199} w={124} label="Datos" />
          <ListButton x={185} y={199} w={124} label="Cancelar" />
        </>
      ) : (
        <>
          {/* Más a la derecha que en el BFLYT (x = 40) para no pisar el círculo del icono elegido (Jose, 30/11/2026). */}
          <UText text="l" x={62} y={46} font="numeros" color="#e3c549" />
          <UText text="50" x={72} y={45} font="numeros" color={INK} />
          <ListHp cx={91} cy={64} hp={hp[active]} max={card.stats[0]} />
          {STAT_LABELS.slice(1).map((label, i) => (
            <div key={label}>
              <UText text={label} x={46} y={80 + 20 * i} font="general" color={INK} outline={null} />
              <UText text={String(card.stats[i + 1])} x={146} y={80 + 20 * i} font="general" color={INK} outline={null} align="right" />
            </div>
          ))}
          <ListExp cx={95} cy={185} percent={40} width={98} />
          {/* Botones de movimiento como en la pantalla de lucha, con el cuerpo en x = 163 y recortados por el borde derecho. */}
          {card.moves.map(([name, type], i) => (
            <div key={name}>
              <MoveButtonFrame x={163} y={3 + 48 * i} color={TYPE_COLORS[type]} />
              <UText text={name} x={178} y={7 + 48 * i} font="general" />
              <Img src={`${UI}/tipos/${type}.png`} x={176} y={27 + 48 * i} w={50} h={20} />
            </div>
          ))}
          <UText text={card.ability} x={158} y={197} font="general" color={INK} outline={null} />
          <Img src={`${PL}/Icon_Item.png`} x={140} y={217} w={20} h={20} />
          <UText text={card.item} x={158} y={217} font="general" color={INK} outline={null} />
          <InfoButton cx={310} cy={207} />
          <InfoButton cx={310} cy={227} />
          {/* Descripciones del juego (src/generated/arbol/descriptions-es.json), partidas a mano para la maqueta. */}
          {popup === 'habilidad' && <InfoPopup title={card.ability} lines={['Evita que el rival pueda debilitarlo de un solo', 'golpe cuando tiene los PS al máximo. También', 'anula los movimientos fulminantes.']} />}
          {popup === 'objeto' && <InfoPopup title={card.item} lines={['Aumentan la potencia de los ataques especiales', 'del Pokémon que las lleva, pero solo le', 'permiten usar un movimiento.']} />}
        </>
      )}
      <BackButton x={-5} y={208} />
    </Screen>
  )
}

export function ArbolSwitchMock() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 8 }}>
      <SwitchScreen page={0} active={1} />
      <SwitchScreen page={1} active={1} />
      <SwitchScreen page={1} active={1} popup="habilidad" />
      <SwitchScreen page={1} active={1} popup="objeto" />
    </div>
  )
}

// ── Combate en escritorio con paneles laterales ──────────────────────────────────────────────────────────────────────────────────────
// Misma estructura que los paneles del PWT (src/ui/battle/side/SidePanel.tsx): Poké Balls de los que quedan, el Pokémon en combate con PS,
// estadísticas, objeto, habilidad y movimientos, y abajo los demás con su barra de PS. Piel del Árbol: la paleta verde de Hoy, iconos de tipo
// y Poké Balls de USUM (`Battle_IcnBall_00/02`), sprites 3D y la hoja de iconos de Showdown.
Object.assign(ICON_INDEX, { spiritomb: 442, lucario: 448, milotic: 350, togekiss: 468, garchomp: 445, roserade: 407 })

/** Icono de categoría de USUM (`waza_icon_all`, a/0/6/7 entrada 1: estado, físico y especial en franjas de 41 × 18), como el icono de
 * categoría de los paneles del PWT. */
const CATEGORY_ROW: Record<string, number> = { Estado: 1, 'Físico': 21, Especial: 41 }
function CategoryChip({ category }: { category: string }) {
  return <span title={category} style={{ display: 'inline-block', width: 41, height: 18, flex: 'none', background: `url(${UI}/a-0-6-7-1/waza_icon_all.png) -5px -${CATEGORY_ROW[category]}px` }} />
}

type SideMember = { card: Card; hp: number; fainted?: boolean; pp: string[] }

function SideIcon({ id, faded }: { id: string; faded?: boolean }) {
  const i = ICON_INDEX[id]
  return <div style={{ width: 40, height: 30, opacity: faded ? 0.35 : 1, background: `url(/ui/usum/pokemonicons-sheet.png) -${(i % 12) * 40}px -${Math.floor(i / 12) * 30}px` }} />
}

function SideHp({ hp, max, showNumbers }: { hp: number; max: number; showNumbers: boolean }) {
  const pct = 100 * hp / max
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ flex: 1, height: 8, background: '#0b130e', borderRadius: 4, border: '1px solid #f1ead8', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: pct > 50 ? 'linear-gradient(90deg, rgb(184,255,55), rgb(0,255,31))' : pct > 20 ? '#ffd23a' : '#ff5a3c' }} />
      </div>
      <span style={{ fontSize: 15, minWidth: 64, textAlign: 'right' }}>{showNumbers ? `${hp}/${max}` : `${Math.round(pct)} %`}</span>
    </div>
  )
}

function ArbolSidePanel({ title, rival, members }: { title: string; rival?: boolean; members: SideMember[] }) {
  const [active, ...rest] = members
  const c = active.card
  return (
    <div style={{ width: 380, background: TREE.panel, border: `3px solid ${rival ? '#e9c46a' : '#6fd3a0'}`, borderRadius: 14, padding: 12, color: TREE.text, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Título con la fuente general de la ROM a 1,4 aumentos, con contorno, como los rótulos del juego (la del navegador no pegaba). */}
        <span style={{ position: 'relative', display: 'inline-block', width: textWidth(title, 'general') * 1.4, height: 22 }}>
          <span style={{ position: 'absolute', left: 0, top: 0, transform: 'scale(1.4)', transformOrigin: '0 0' }}>
            <UText text={title} x={0} y={-2} font="general" color={rival ? '#ffd860' : '#8ff0c0'} />
          </span>
        </span>
        <span style={{ display: 'flex', gap: 3 }}>
          {members.map(m => <img key={m.card.id} src={`${UI}/a-0-6-8-0/Battle_IcnBall_0${m.fainted ? 2 : 0}.png`} alt="" width={14} height={14} />)}
        </span>
      </div>
      <div style={{ background: '#0f1a14', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FitSprite id={c.id} w={72} h={64} />
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}><span style={{ fontSize: 18 }}>{c.name}</span><span style={{ fontSize: 13, color: TREE.accent }}>Nv. 50</span></div>
            <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>{c.types.map(t => <TypeIcon key={t} type={t} />)}</div>
          </div>
        </div>
        <SideHp hp={active.hp} max={c.stats[0]} showNumbers={!rival} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 3, textAlign: 'center' }}>
          {['PS', 'Ata', 'Def', 'AtE', 'DfE', 'Vel'].map((label, i) => (
            <div key={label} style={{ background: TREE.panel, borderRadius: 4, padding: '3px 0' }}>
              <div style={{ fontSize: 11, color: TREE.muted }}>{label}</div><div style={{ fontSize: 15 }}>{c.stats[i]}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '4px 10px', fontSize: 14, alignItems: 'center' }}>
          <span style={{ color: TREE.accent }}>Objeto</span><span style={{ textDecoration: 'underline dotted' }}>{c.item}</span><img src={`${PL}/Common_Button_Info_00.png`} alt="" width={18} height={18} />
          <span style={{ color: TREE.accent }}>Habilidad</span><span style={{ textDecoration: 'underline dotted' }}>{c.ability}</span><img src={`${PL}/Common_Button_Info_00.png`} alt="" width={18} height={18} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {c.moves.map(([name, type, category], i) => (
            <div key={name} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', gap: 8, alignItems: 'center', background: TREE.panel, borderRadius: 4, padding: '3px 6px', borderLeft: `4px solid ${TYPE_COLORS[type]}` }}>
              <TypeIcon type={type} /><span style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}><CategoryChip category={category} />{name}</span>
              <span />
              <span style={{ fontSize: 13, color: TREE.muted }}>{active.pp[i]}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
        {rest.map(m => (
          <div key={m.card.id} style={{ background: '#0f1a14', borderRadius: 6, padding: '4px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <SideIcon id={m.card.id} faded={m.fainted} />
            <div style={{ width: '80%', height: 3, background: '#0b130e' }}><div style={{ width: `${100 * m.hp / m.card.stats[0]}%`, height: '100%', background: '#3ee06a' }} /></div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12, color: TREE.muted }}>Pulsa un movimiento, el objeto, la habilidad o un Pokémon de abajo para ver sus datos aquí.</div>
    </div>
  )
}

export function ArbolDesktopBattleMock() {
  const player: SideMember[] = TEAM.map((card, i) => ({ card, hp: [58, 120, 155, 170, 0, 153][i], fainted: i === 4, pp: ['14/15', '9/10', '10/10', '20/20'] }))
  const rivalOrder = ['garchomp', 'spiritomb', 'lucario', 'milotic', 'togekiss', 'roserade']
  const rival: SideMember[] = rivalOrder.map(id => {
    const card = RIVAL_CARDS.find(c => c.id === id)!
    return { card, hp: id === 'garchomp' ? 150 : card.stats[0], pp: ['10/10', '5/5', '10/10', '15/15'] }
  })
  return (
    <div style={{ background: TREE.bg, minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 20, padding: 16, boxSizing: 'border-box',
      fontFamily: "'Pixelify Sans', system-ui, sans-serif" }}>
      <ArbolSidePanel title="Tu equipo" members={player} />
      {/* Las dos pantallas a 1,4 aumentos (en vez de 2) para que quepan entre los paneles, como el combate del PWT. */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, zoom: 0.7 }}>
        <TopScreen />
        <MovesScreen />
      </div>
      <ArbolSidePanel title="Cintia" rival members={rival} />
    </div>
  )
}

// ── Menú principal de combate (Battle_MIN_LOW_000, a/0/6/7 entrada 4; composición extraída por Codex con las sobrescrituras de prt1) ──
const MM = `${UI}/a-0-6-7-4`
const MM_ART = `${MM}/Battle_MainButton_All_mmj_diario.png` // BOLSA → RIVAL y HUIR → RENDIRSE (scripts/rom/usum_relabel.py)
const MM_MASK = `${MM}/Battle_MainButton_All_mmj_alpha.png`

/** Recorte (sx, sy, w, h) del atlas de 256 × 256 dibujado en (x, y) con su máscara; `shadow` lo pinta negro al 104/255 (sombra del botón). */
function AtlasPiece({ sx, sy, w, h, x, y, shadow, style }: { sx: number; sy: number; w: number; h: number; x: number; y: number; shadow?: boolean; style?: CSSProperties }) {
  const pos = `-${sx}px -${sy}px`
  return (
    <div style={{ ...box(x, y, w, h), background: shadow ? `rgba(0,0,0,${104 / 255})` : `url(${MM_ART}) ${pos} / 256px 256px`,
      WebkitMaskImage: `url(${MM_MASK})`, maskImage: `url(${MM_MASK})`, WebkitMaskPosition: pos, maskPosition: pos,
      WebkitMaskSize: '256px 256px', maskSize: '256px 256px', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', ...style }} />
  )
}

/** Icono de un Pokémon en combate sobre su bandeja (`Battle_BTN_LOW_007`): fondo `Battle_IconBG_00` 60 × 40, icono reflejado y la «i». */
function MenuPokeIcon({ id, cx, cy, mirror }: { id: string; cx: number; cy: number; mirror: boolean }) {
  return (
    <>
      <Img src={`${MM}/Battle_IconBG_00_mmj.png`} x={cx - 30} y={cy - 14} w={60} h={40} />
      {/* Los iconos de Showdown miran a la izquierda: el tuyo se refleja para mirar al rival; el del rival se queda mirando a la izquierda. */}
      <div style={{ ...box(cx - 20, cy - 19 + 8, 40, 30), transform: mirror ? 'scaleX(-1)' : undefined }}><PokeIcon id={id} cx={20} cy={15} /></div>
      <Img src={`${MM}/Battle_info.png`} x={cx - 31} y={cy - 32} w={24} h={24} />
    </>
  )
}

function MainMenuScreen() {
  return (
    <Screen width={320} height={240} background="#3a8fe0">
      <Img src={`${UI}/a-0-6-7-0/Battle_BG_00_mmj.png`} x={0} y={0} w={320} h={240} />
      {/* Iconos de los dos Pokémon en combate (RT el rival, LB el tuyo). */}
      <MenuPokeIcon id="garchomp" cx={204} cy={83} mirror={false} />
      <MenuPokeIcon id="incineroar" cx={120} cy={145} mirror />
      {/* Marcos de arriba y abajo: la franja (0, 210, 160, 40) repetida en espejo a 320 px; el de abajo, volteado. */}
      {[{ y: -6, flip: false }, { y: 206, flip: true }].map(({ y, flip }) => (
        <div key={y} style={{ ...box(0, y, 320, 40), transform: flip ? 'scaleY(-1)' : undefined }}>
          <AtlasPiece sx={0} sy={210} w={160} h={40} x={0} y={0} style={{ transform: 'scaleX(-1)' }} />
          <AtlasPiece sx={0} sy={210} w={160} h={40} x={160} y={0} />
        </div>
      ))}
      <AtlasPiece sx={162} sy={0} w={92} h={106} x={-2} y={16} shadow />
      <AtlasPiece sx={162} sy={0} w={92} h={106} x={-5} y={13} />
      <AtlasPiece sx={162} sy={108} w={92} h={106} x={-2} y={124} shadow />
      <AtlasPiece sx={162} sy={108} w={92} h={106} x={-5} y={121} />
      <AtlasPiece sx={0} sy={0} w={88} h={208} x={235} y={19} shadow />
      <AtlasPiece sx={0} sy={0} w={88} h={208} x={232} y={16} />
      {/* RENDIRSE: la pieza vertical del atlas (56 × 170) girada 90° a la izquierda queda en horizontal, 170 × 56 en (75, 184). */}
      {[{ d: 3, shadow: true }, { d: 0, shadow: false }].map(({ d, shadow }) => (
        <AtlasPiece key={d} sx={90} sy={0} w={56} h={170} x={75 + d + 57} y={184 + d - 57} shadow={shadow} style={{ transform: 'rotate(-90deg)' }} />
      ))}
    </Screen>
  )
}

export function ArbolMainMenuMock() {
  return <div style={{ display: 'flex', justifyContent: 'center', padding: 8 }}><MainMenuScreen /></div>
}

// ── Detalle del Pokémon en combate (la «i» del menú principal): Battle_STA_LOW_000, a/0/6/7 entrada 9 (informe de Codex, 30/11/2026) ──
const ST = `${UI}/a-0-6-7-9`
const STAT_ROWS = ['Ataque', 'Defensa', 'At. Esp.', 'Def. Esp.', 'Velocidad']

/** Indicador de cambios de una característica (`Battle_PLT_LOW_006`): línea de puntos `Battle_Icon_BallNull_00a` (64 × 8 reflejada a 128) y
 * seis huecos de 12 × 12 en x = ±6, ±18, ±30; las subidas son `Battle_Cur_00b` (▲ rosa) y las bajadas `Battle_Cur_00a` (▼ azul). */
function StageMeter({ cx, cy, stage }: { cx: number; cy: number; stage: number }) {
  const slots = [-30, -18, -6, 6, 18, 30]
  return (
    <>
      <Img src={`${ST}/Battle_Icon_BallNull_00a.png`} x={cx - 64} y={cy - 4} w={64} h={8} />
      <Img src={`${ST}/Battle_Icon_BallNull_00a.png`} x={cx} y={cy - 4} w={64} h={8} style={{ transform: 'scaleX(-1)' }} />
      {slots.slice(0, Math.abs(stage)).map(dx => (
        <Img key={dx} src={`${ST}/Battle_Cur_00${stage > 0 ? 'b' : 'a'}.png`} x={cx + dx - 6} y={cy - 6} w={12} h={12} />
      ))}
    </>
  )
}

function StatusScreen({ side, popup }: { side: 'own' | 'rival'; popup?: 'habilidad' | 'efecto' }) {
  const own = side === 'own'
  const card = own ? TEAM[0] : RIVAL_CARDS.find(c => c.id === 'garchomp')!
  // Fondo: degradado `Battle_BG_02` (propio) o `_02b` (rival) estirado, con el dibujo `Battle_BG_pattern_00` teñido por sus colores de vértice
  // (azul → verde propio, naranja rival) al 50 %.
  const [top, bottom] = own ? ['rgb(27,192,234)', 'rgb(38,222,176)'] : ['rgb(234,85,27)', 'rgb(221,124,37)']
  const pattern = `url(${ST}/Battle_BG_pattern_00.png)`
  const stages = own ? [1, 0, 0, 0, -1] : [0, 0, 0, 0, 2]
  // Solo efectos de campo con duración: los de habilidades como Intimidación ya se ven en los cambios de características (Jose, 30/11/2026).
  const effects = [['Tormenta Arena', '3']]
  return (
    <Screen width={320} height={240} background="#0a2c2e">
      <div style={{ ...box(0, 0, 320, 240), background: `url(${ST}/Battle_BG_0${own ? 2 : '2b'}.png) 0 0 / 320px 240px` }} />
      <div style={{ ...box(-20, -20, 360, 280), opacity: 128 / 255, background: `linear-gradient(${top}, ${bottom})`,
        WebkitMaskImage: pattern, maskImage: pattern, WebkitMaskSize: '360px 280px', maskSize: '360px 280px' }} />
      {/* Caja de PS incrustada (`Battle_PLT_UPP_098`) centrada en (112, 22): la misma que la del combate, desplazada. */}
      <Img src={`${UI}/a-0-6-8-0/Battle_HPBG_01.png`} x={52} y={9} w={120} h={26} />
      <UText text={card.name} x={53} y={-2} font="combate" />
      <UText text={own ? 'M' : 'F'} x={132} y={1} font="numeros" color={own ? '#4a9cff' : '#ff7ad0'} />
      <UText text="l" x={141} y={2} font="numeros" color="#e3c549" />
      <UText text="50" x={152} y={1} font="numeros" />
      <HpBar x={54} y={14} percent={own ? 35 : 82} />
      {own && <UText text="58／１７０" x={62} y={24} font="numeros" />}
      <div style={{ ...box(3, 13, 40, 30), transform: own ? 'scaleX(-1)' : undefined }}><PokeIcon id={card.id} cx={20} cy={15} /></div>
      {card.types.map((t, i) => <Img key={t} src={`${UI}/tipos/${t}.png`} x={177 + 51 * i} y={24} w={50} h={20} />)}
      {STAT_ROWS.map((label, i) => (
        <div key={label}>
          <UText text={label} x={4} y={46 + 20 * i} font="general" />
          <StageMeter cx={112} cy={57 + 20 * i} stage={stages[i]} />
        </div>
      ))}
      {['Precisión', 'Evasión'].map((label, i) => (
        <div key={label}>
          <UText text={label} x={150} y={46 + 20 * i} font="general" />
          <StageMeter cx={278} cy={57 + 20 * i} stage={0} />
        </div>
      ))}
      {/* Habilidad y objeto: solo los propios (la variante del rival los oculta). */}
      {own && (
        <>
          <UText text={card.ability} x={150} y={86} font="general" />
          <InfoButton cx={300} cy={96} />
          <UText text={card.item} x={150} y={106} font="general" />
          <InfoButton cx={300} cy={116} />
        </>
      )}
      {/* Efectos activos: descripción, turnos que quedan y su «i». */}
      {effects.map(([name, turns], i) => (
        <div key={name}>
          <UText text={name} x={51} y={152 + 20 * i} font="general" />
          {turns && <UText text={turns} x={241} y={152 + 20 * i} font="general" align="right" />}
          <InfoButton cx={255} cy={162 + 20 * i} />
        </div>
      ))}
      <Img src={`${ST}/Common_Cursor_03_blue.png`} x={13} y={180} w={16} h={24} style={{ transform: 'scaleX(-1)' }} />
      <Img src={`${ST}/Common_Cursor_03_blue.png`} x={281} y={180} w={16} h={24} />
      {[157, 165].map((x, i) => <Img key={x} src={`${ST}/battle_pagedot.png`} x={x} y={229} w={6} h={6} style={{ filter: i === (own ? 0 : 1) ? undefined : 'brightness(0)', opacity: 200 / 255 }} />)}
      <BackButton x={-5} y={208} />
      {/* La «i» abre la misma ventana de descripción que en el menú de cambio (`Common_MSG_LOW_000`). */}
      {popup === 'habilidad' && <InfoPopup title={card.ability} lines={['Potencia sus movimientos de tipo Fuego cuando', 'le quedan pocos PS.']} />}
      {popup === 'efecto' && <InfoPopup title="Tormenta Arena" lines={['Daña en cada turno a los Pokémon que no son de', 'tipo Roca, Tierra o Acero y sube la Def. Esp.', 'de los de tipo Roca. Quedan 3 turnos.']} />}
    </Screen>
  )
}

export function ArbolStatusMock() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 8 }}>
      <StatusScreen side="own" />
      <StatusScreen side="rival" />
      <StatusScreen side="own" popup="habilidad" />
      <StatusScreen side="own" popup="efecto" />
    </div>
  )
}

// ── Resultado del Árbol ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Misma información que el Resultado del PWT (src/ui/result/ResultScreen.tsx) con la piel de Hoy: título con la fuente de la ROM, la
// entrenadora en 3D sobre el escenario, el equipo con los debilitados apagados y los mismos botones. Los rótulos WIN/LOSE de la ROM
// (`vs_text_*`, a/2/4/2 entrada 10) están en inglés también en la versión española: no se usan.
function ResultCard({ won }: { won: boolean }) {
  const fainted = won ? [false, false, true, false, true, false] : [true, true, true, true, true, true]
  return (
    <div style={{ width: 440, background: TREE.panel, border: `3px solid ${won ? TREE.accent : '#7a8a80'}`, borderRadius: 14, padding: 16, color: TREE.text,
      display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
      {/* Título en el estilo de los rótulos WIN/LOSE del juego (scripts/rom/usum_relabel.py). */}
      <img src={`${MM}/Titulo_${won ? 'Victoria' : 'Derrota'}.png`} alt={won ? 'Victoria' : 'Derrota'} style={{ height: 50, imageRendering: 'pixelated' }} />
      <div style={{ position: 'relative', width: 400, height: 150, borderRadius: 10, overflow: 'hidden' }}>
        <img src={`${FIELD}/t1.png`} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...NIGHT_LIGHT }} />
        <img src={`${SPRITES_3D}/cintia-front.webp`} alt="" style={{ position: 'absolute', left: 120, top: -30, width: 200, height: 200, ...NIGHT_LIGHT, filter: won ? 'brightness(0.55) saturate(0.7)' : 'brightness(0.72) saturate(0.9)' }} />
      </div>
      <div style={{ fontSize: 16 }}>{won ? '¡Has ganado a Cintia!' : 'Todos tus Pokémon se han debilitado.'}</div>
      <div style={{ display: 'flex', gap: 6 }}>
        {TEAM.map((m, i) => <div key={m.id} style={{ background: '#0f1a14', borderRadius: 6, padding: 2 }}><SideIcon id={m.id} faded={fainted[i]} /></div>)}
      </div>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', gap: 18, fontSize: 14, color: TREE.muted }}>
        <li>Turnos: {won ? 14 : 11}</li>
        <li>Pokémon en pie: {won ? 4 : 0}</li>
        {!won && <li>Rivales debilitados: 4/6</li>}
      </ul>
      <div style={{ fontSize: 12, color: TREE.muted, textAlign: 'center' }}>Combate oficial registrado. «Otro combate» es una práctica: no cuenta para nada.</div>
      <div style={{ fontSize: 14 }}>Próximo reto en <span style={{ color: TREE.accent }}>09:41:22</span></div>
      <div style={{ display: 'flex', gap: 10, width: '100%' }}>
        <button style={{ flex: 1, background: '#2f6b3a', color: '#fff', border: `2px solid ${TREE.accent}`, borderRadius: 10, padding: '10px 0', font: 'inherit' }}>Otro combate</button>
        <button style={{ flex: 1, background: 'transparent', color: TREE.text, border: `2px solid ${TREE.panelLine}`, borderRadius: 10, padding: '10px 0', font: 'inherit' }}>Volver a Hoy</button>
      </div>
    </div>
  )
}

export function ArbolResultMock() {
  return (
    <div style={{ background: TREE.bg, minHeight: '100vh', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', gap: 20, padding: 16,
      boxSizing: 'border-box', fontFamily: "'Pixelify Sans', system-ui, sans-serif" }}>
      <ResultCard won />
      <ResultCard won={false} />
    </div>
  )
}
