export type Sprite3d = {
  width: number
  height: number
  spriteScale: number
  anchor: number[] | { x: number; y: number }
  /** Encuadre offline; sus bounds proyectados no sustituyen la unión alfa. */
  framing?: { version?: number; fov?: number; spriteScale?: number; center?: number[]; bounds?: { minX: number; minY: number; maxX: number; maxY: number } }
  /** Unión alfa de los fotogramas publicados; una sola pose en el lote fijo. */
  bounds: number[]
}

export function arbolSpriteAnchor(metadata: Sprite3d): number[] {
  return Array.isArray(metadata.anchor) ? metadata.anchor : [metadata.anchor.x, metadata.anchor.y]
}

type Slot = 'front' | 'back' | 'trainer' | 'intro'
export type ArbolField = 't1' | 't2'

// Referencias de combate.png: lienzos de 162 px (rival/entrenador) y 274 px (jugador).
// Se fija el origen del modelo; el margen transparente varía con el encuadre offline.
const FEET_Y = 32 + 305.024738332918 * 162 / 384
const slots = {
  front: { x: 300, y: 24 + 305.024738332918 * 162 / 384, scale: 162 / 384, left: 180, right: 395, top: 32, bottom: 190 },
  back: { x: 87, y: 34 + 307.1397273088269 * 274 / 384, scale: 274 / 384, left: -50, right: 236, top: 36, bottom: 308 },
  trainer: { x: 366, y: FEET_Y, scale: 162 / 384, left: 320, right: 400, top: 32, bottom: 190 },
  intro: { x: 200, y: 220, scale: .65, left: 80, right: 320, top: 32, bottom: 225 },
} as const

/**
 * El entrenador se retrasa para que el Pokémon quede delante (Jose, 16/12/2026): 90 % de tamaño y pies 8 px más arriba, a la
 * altura de los del Pokémon (y ≈ 153); más abajo parecía delante aunque se pintara detrás (Rojo y Azul), y más arriba quedaba
 * en el borde de la tarima, contra el escalón y el mar. Se acerca al centro del puente, donde su borde está más lejos: en t1,
 * 15 px a la izquierda; en t2 (Rojo y Azul), 20 px, sin llegar a la barandilla.
 */
export const TRAINER_DEPTH: Record<ArbolField, { scale: number; dx: number; dy: number }> = {
  t1: { scale: .9, dx: -15, dy: 8 },
  t2: { scale: .9, dx: -20, dy: 8 },
}

/**
 * Retoque de un entrenador concreto sobre `TRAINER_DEPTH`, en px de la pantalla (x a la derecha, y hacia el fondo). Aquiles abre las
 * piernas más que los demás y el pie de detrás quedaba en el borde de la tarima: va 5 px a la derecha y 4 px hacia delante (Jose,
 * 17/12/2026). La mano de la bola no lo tiene en cuenta: son unos píxeles.
 */
export const TRAINER_NUDGE: Readonly<Record<string, { dx: number; dy: number }>> = { aquiles: { dx: 5, dy: -4 } }

/** Mano estimada del entrenador (origen de la bola), con el retraso de su escenario. */
export function arbolTrainerHand(field: ArbolField) {
  const depth = TRAINER_DEPTH[field]
  return { x: 366 + depth.dx, y: FEET_Y - depth.dy - (FEET_Y - 106) * depth.scale }
}

// Tamaño mínimo de la dimensión dominante sin altura conocida. Rival: 72 px (Jose, 02/12/2026). El jugador conserva 104 px:
// su lienzo es mayor y no comparte plano con el entrenador.
const MIN_SIZE: Record<Slot, number> = { front: 72, back: 104, trainer: 0, intro: 0 }

/**
 * Tamaño del rival según su altura (Jose, 16/12/2026): un Pokémon de 1,6 m sale tan alto como el entrenador medio (`referencePx`,
 * media de las siluetas de los 14 entrenadores originales sin retrasar; no se recalcula al añadir rivales, DEC-131). Es la misma para
 * todos: el tamaño de cada Pokémon no depende del rival (con la del entrenador de la escena, Sina, de modelo bajo, y Guzmán, agachado,
 * dejaban diminutos a sus Pokémon). La altura en pantalla crece con la proporción elevada a 0,75 (con la raíz cuadrada, Toucannon, de
 * 1,1 m, salía casi como Trevenant, de 1,5 m). Por encima de 1,6 m se usó la raíz cúbica hasta el 17/12/2026: dejaba pequeños a los
 * legendarios (Xerneas, de 3 m, apenas un tercio más alto que Lysson). Topes: 48 px de alto como mínimo, 158 px de alto del cuerpo
 * (fotograma típico, no la unión del aleteo: con la unión Yveltal se quedaba en 86 px) y 240 px de ancho (con 200, Gyarados salía más
 * bajo que Drampa; con 158, alas y colas los encogían aún más). Se mide la altura de la silueta, no la mayor: Garchomp es más ancho que
 * alto y con la mayor salía más bajo que el entrenador. El alto es la mediana por fotograma, no la unión de toda la animación.
 */
export const ARBOL_SIZE = { referenceHeight: 1.6, referencePx: 92, minHeight: 48, maxHeight: 158, maxWidth: 240 } as const

export function arbolRivalHeight(heightm: number) {
  const ratio = heightm / ARBOL_SIZE.referenceHeight
  return Math.max(ARBOL_SIZE.minHeight, ARBOL_SIZE.referencePx * ratio ** .75)
}

/** Altura en pantalla de la silueta del entrenador sin retrasar; `ARBOL_SIZE.referencePx` es la media de los 14 originales. */
export function arbolTrainerReference(metadata: Sprite3d) {
  const [, top, , bottom] = metadata.bounds
  const scene = slots.trainer
  return (bottom - top) * Math.min(scene.scale / metadata.spriteScale, (scene.bottom - scene.top) / (bottom - top))
}

/** Altura de la Pokédex (m) y mediana del alto de la silueta por fotograma (px del lienzo; `gen:arbol-heights`). */
export type ArbolSize = { heightm: number; frameHeight: number }
type Options = { field?: ArbolField; size?: ArbolSize; trainerId?: string }

/** Encuadre de combate compartido con la maqueta. */
export function arbolSpritePlacement(metadata: Sprite3d, slot: Slot, options: Options = {}) {
  const scene = slots[slot]
  const [left, top, right, bottom] = metadata.bounds
  const width = right - left
  const height = bottom - top
  // v2 amplía el detalle offline (spriteScale > 1): dividir conserva el tamaño
  // de la silueta en pantalla. El mínimo y los límites también son invariantes.
  // Deshacer spriteScale sin tope agrandaría Wailord unas veinte veces.
  // La cámara común del render offline deja diminutos los modelos pequeños.
  // Sin altura conocida, acerca la cámara hasta que la dimensión dominante ocupe al menos MIN_SIZE px.
  // Entrenadores e intro no se acercan.
  const minimum = MIN_SIZE[slot]
  // El alto se mide con la mediana por fotograma: la unión incluye aleteo y vaivén y dejaba pequeños a los voladores
  // (Mandibuzz, 328 px de unión frente a 219). La unión sigue acotando el hueco del rival.
  const size = slot === 'front' ? options.size : undefined
  const battleFactor = size
    ? Math.min(arbolRivalHeight(size.heightm) / size.frameHeight, ARBOL_SIZE.maxHeight / size.frameHeight, ARBOL_SIZE.maxWidth / width)
    : Math.max(scene.scale / metadata.spriteScale, minimum / Math.max(width, height))
  const field = slot === 'trainer' && options.field ? TRAINER_DEPTH[options.field] : { scale: 1, dx: 0, dy: 0 }
  const nudge = slot === 'trainer' && options.trainerId ? TRAINER_NUDGE[options.trainerId] : undefined
  const depth = nudge ? { ...field, dx: field.dx + nudge.dx, dy: field.dy + nudge.dy } : field
  const factor = slot === 'intro' ? scene.scale / metadata.spriteScale : size ? battleFactor : Math.min(battleFactor,
    (scene.right - scene.left) / width, (scene.bottom - scene.top) / height,
    slot === 'back' ? (198 - scene.top) / (.6 * height) : Infinity) * depth.scale
  const [anchorX, anchorY] = arbolSpriteAnchor(metadata)
  let x = scene.x + depth.dx - anchorX * factor
  let y = scene.y - depth.dy - anchorY * factor
  // El jugador se recorta naturalmente por abajo, pero al menos el 60 % del cuerpo
  // queda sobre el HUD (y=198), incluso si es diminuto o flota lejos del origen.
  const floor = slot === 'back' ? Math.min(scene.bottom, 198 + height * factor * .4) : scene.bottom
  if (size) {
    // El rival con altura conocida conserva el sitio de sus pies (Jose, 17/12/2026): si no cabe, lo que sobra se corta en el borde de
    // la pantalla o pasa por detrás de su barra de vida, en vez de desplazarlo hacia el centro del campo. Solo no cruza el borde izquierdo
    // de su hueco.
    x = Math.max(scene.left - left * factor, x)
  } else if (slot !== 'intro') {
    x = Math.max(scene.left - left * factor, Math.min(x, scene.right - right * factor))
    y = Math.max(scene.top - top * factor, Math.min(y, floor - bottom * factor))
  }
  return { left: x, top: y, width: metadata.width * factor, height: metadata.height * factor }
}
