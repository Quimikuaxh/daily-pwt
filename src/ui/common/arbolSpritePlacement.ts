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

// Referencias de combate.png: lienzos de 162 px (rival/entrenador) y 274 px (jugador).
// Se fija el origen del modelo; el margen transparente varía con el encuadre offline.
const slots = {
  front: { x: 300, y: 24 + 305.024738332918 * 162 / 384, scale: 162 / 384, left: 180, right: 395, top: 32, bottom: 190 },
  back: { x: 87, y: 34 + 307.1397273088269 * 274 / 384, scale: 274 / 384, left: -50, right: 236, top: 36, bottom: 308 },
  trainer: { x: 366, y: 32 + 305.024738332918 * 162 / 384, scale: 162 / 384, left: 320, right: 400, top: 32, bottom: 190 },
  intro: { x: 200, y: 220, scale: .65, left: 80, right: 320, top: 32, bottom: 225 },
} as const

// Tamaño mínimo de la dimensión dominante. Rival: 72 px (Jose, 02/12/2026). Con 104 px Lucario (1,2 m)
// salía tan alto como el entrenador (Cintia, 104 px); a 72 px guarda la proporción real frente a él y los
// Pokémon diminutos siguen siendo legibles. Se descartó agrandar a los entrenadores: quedaban más altos que
// Garchomp (1,9 m), que con la escala de combate.png ya está en proporción. El jugador conserva 104 px:
// su lienzo es mayor y no comparte plano con el entrenador.
const MIN_SIZE: Record<Slot, number> = { front: 72, back: 104, trainer: 0, intro: 0 }

/** Encuadre de combate compartido con la maqueta; nunca usa la altura de la Pokédex. */
export function arbolSpritePlacement(metadata: Sprite3d, slot: Slot) {
  const scene = slots[slot]
  const [left, top, right, bottom] = metadata.bounds
  const width = right - left
  const height = bottom - top
  // v2 amplía el detalle offline (spriteScale > 1): dividir conserva el tamaño
  // de la silueta en pantalla. El mínimo y los límites también son invariantes.
  // Deshacer spriteScale sin tope agrandaría Wailord unas veinte veces.
  // La cámara común del render offline deja diminutos los modelos pequeños.
  // Conserva la referencia aprobada y acerca la cámara hasta que la dimensión
  // dominante ocupe al menos MIN_SIZE px. No iguala alturas:
  // las siluetas anchas siguen siendo bajas. Entrenadores e intro no se acercan.
  const minimum = MIN_SIZE[slot]
  const battleFactor = Math.max(scene.scale / metadata.spriteScale, minimum / Math.max(width, height))
  const factor = slot === 'intro' ? scene.scale / metadata.spriteScale : Math.min(battleFactor,
    (scene.right - scene.left) / width, (scene.bottom - scene.top) / height,
    slot === 'back' ? (198 - scene.top) / (.6 * height) : Infinity)
  const [anchorX, anchorY] = arbolSpriteAnchor(metadata)
  let x = scene.x - anchorX * factor
  let y = scene.y - anchorY * factor
  // El jugador se recorta naturalmente por abajo, pero al menos el 60 % del cuerpo
  // queda sobre el HUD (y=198), incluso si es diminuto o flota lejos del origen.
  const floor = slot === 'back' ? Math.min(scene.bottom, 198 + height * factor * .4) : scene.bottom
  if (slot !== 'intro') {
    x = Math.max(scene.left - left * factor, Math.min(x, scene.right - right * factor))
    y = Math.max(scene.top - top * factor, Math.min(y, floor - bottom * factor))
  }
  return { left: x, top: y, width: metadata.width * factor, height: metadata.height * factor }
}
