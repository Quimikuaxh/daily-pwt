import { GIMMICK_EFFECTS, Z_EFFECTS } from './gimmickEffects'

/**
 * Animaciones de movimientos (DEC-53): dibujadas por código en el lienzo de la pantalla de arriba (256x192), en píxeles enteros y sin
 * suavizado, con los colores del tipo. Cada efecto es una función pura del progreso (0 a 1): se puede probar fotograma a fotograma.
 */

export type Point = { x: number; y: number }

/**
 * Lo que necesita un efecto: quién lo usa, a quién va, tipo y colores del movimiento, y un azar determinista que se crea de nuevo en cada
 * fotograma con la misma semilla (las esquirlas y gotas no saltan de un fotograma a otro).
 */
export type FxContext = {
  user: Point
  target: Point
  type: string
  color: string
  light: string
  dark: string
  random: () => number
  /** Tamaño del lienzo: 256 × 192 en el PWT, 400 × 240 en el Árbol (Jose, 15/12/2026: Surf y los climas se quedaban cortados). */
  width: number
  height: number
}

/** Alto del campo bajo el que se pintan los efectos de pantalla completa: 150 de 192 en el PWT (por encima de la caja de mensajes). */
const fieldHeight = (c: FxContext, ds: number): number => Math.round((ds * c.height) / 192)

/** Temblor de un sprite o de toda la pantalla en un instante del efecto, en píxeles lógicos. */
export type Shake = { who: 'user' | 'target' | 'screen'; dx: number; dy: number }

export type Painter = {
  /** Pinta un cuadrado de `size` píxeles con la esquina en coordenadas enteras. */
  dot: (x: number, y: number, size: number, color: string) => void
}

export type Effect = {
  /** Duración a x1 en ms (la velocidad del combate la divide). La cola debe reservar este tiempo; los movimientos normales caben en «X usó Y». */
  duration: number
  draw: (paint: Painter, progress: number, context: FxContext) => void
  shake?: (progress: number) => Shake | null
}

export type FxKind = 'hit' | 'bite' | 'punch' | 'kick' | 'slash' | 'shot' | 'boost' | 'drop' | 'status' | 'heal' | 'protect' | 'substitute' | 'weather' | 'hazard' | 'screen' | 'self' | 'foe'

// ---------- utilidades ----------

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))
/** Progreso de un tramo [start, end] dentro del efecto: 0 antes, 1 después. */
const phase = (progress: number, start: number, end: number): number => clamp01((progress - start) / (end - start))
const inPhase = (progress: number, start: number, end: number): boolean => progress >= start && progress < end
const lerp = (from: number, to: number, t: number): number => from + (to - from) * t
const lerpPoint = (from: Point, to: Point, t: number): Point => ({ x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) })

/** Puntos de una circunferencia de radio `r` (cada `step` radianes). */
function ring(paint: Painter, center: Point, radius: number, color: string, size = 3, points = 16, offset = 0): void {
  for (let i = 0; i < points; i += 1) {
    const angle = offset + (i / points) * Math.PI * 2
    paint.dot(center.x + Math.cos(angle) * radius, center.y + Math.sin(angle) * radius, size, color)
  }
}

/** Estallido: `rays` rayos de puntos que salen del centro. */
function burst(paint: Painter, center: Point, t: number, color: string, light: string, rays = 8, length = 30): void {
  if (t <= 0 || t >= 1) return
  for (let i = 0; i < rays; i += 1) {
    const angle = (i / rays) * Math.PI * 2 + Math.PI / rays
    for (let step = 0; step < 3; step += 1) {
      const distance = t * length - step * 5
      if (distance < 3) continue
      paint.dot(center.x + Math.cos(angle) * distance, center.y + Math.sin(angle) * distance, step === 0 ? 4 : 3, step === 0 ? light : color)
    }
  }
}

/** Esquirlas al azar alrededor de un punto, que se alejan y caen. Las posiciones salen de `seeds` (fijas por efecto). */
function shards(paint: Painter, center: Point, t: number, seeds: readonly number[], color: string, spread = 34): void {
  if (t <= 0 || t >= 1) return
  for (let i = 0; i < seeds.length; i += 2) {
    const angle = seeds[i] * Math.PI * 2
    const speed = 0.5 + seeds[i + 1]
    paint.dot(center.x + Math.cos(angle) * spread * speed * t, center.y + Math.sin(angle) * spread * speed * t + 16 * t * t, 3, color)
  }
}

function seedsFor(context: FxContext, count: number): number[] {
  return Array.from({ length: count }, () => context.random())
}

/** Bola de `radius` píxeles (disco lleno en cuadrados de 2). */
function orb(paint: Painter, center: Point, radius: number, color: string, light: string): void {
  for (let y = -radius; y <= radius; y += 2) {
    for (let x = -radius; x <= radius; x += 2) {
      if (x * x + y * y <= radius * radius) paint.dot(center.x + x, center.y + y, 2, x + y < -radius * 0.5 ? light : color)
    }
  }
}

/** Haz recto de cuadrados entre dos puntos, con un temblor lateral opcional. */
function beam(paint: Painter, from: Point, to: Point, t: number, color: string, light: string, width = 3, wiggle = 0): void {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const steps = Math.max(1, Math.floor((length * t) / 3))
  const nx = -(to.y - from.y) / length
  const ny = (to.x - from.x) / length
  for (let i = 0; i <= steps; i += 1) {
    const point = lerpPoint(from, to, (i * 3) / length)
    const offset = wiggle ? Math.sin(i * 1.3) * wiggle : 0
    paint.dot(point.x + nx * offset, point.y + ny * offset, width, i % 3 === 0 ? light : color)
  }
}

const shakeTarget = (start: number, end: number, amplitude = 2) => (progress: number): Shake | null =>
  inPhase(progress, start, end) ? { who: 'target', dx: Math.round(Math.sin(progress * 90) * amplitude), dy: 0 } : null

// ---------- genéricas (por categoría y efecto) ----------

/** Golpe físico: destello en el objetivo, estallido y esquirlas; el objetivo tiembla. */
const hit: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    if (inPhase(progress, 0.15, 0.3)) orb(paint, c.target, 10, c.light, '#ffffff')
    burst(paint, c.target, phase(progress, 0.25, 0.75), c.color, c.light)
    shards(paint, c.target, phase(progress, 0.3, 0.9), seeds, c.color)
  },
  shake: shakeTarget(0.25, 0.7),
}

/** Dos filas de `teeth`*2+1 colmillos que se cierran sobre `center` según `close` (0 abiertas, 1 cerradas). */
function jaws(paint: Painter, center: Point, close: number, teeth: number, color: string): void {
  const gap = Math.round(30 * (1 - close)) + 2
  for (let i = -teeth; i <= teeth; i += 1) {
    const x = center.x + i * 7
    for (let k = 0; k < 4; k += 1) {
      const half = 3 - k
      paint.dot(x - half, center.y - gap - 8 + k * 2, half * 2 + 1, color)
      paint.dot(x - half, center.y + gap + 6 - k * 2, half * 2 + 1, color)
    }
  }
}

/** Mordisco: dos filas de colmillos se cierran sobre el objetivo. */
const bite: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    if (progress < 0.6) jaws(paint, c.target, phase(progress, 0.1, 0.45), 3, '#f8f8f8')
    burst(paint, c.target, phase(progress, 0.45, 0.85), c.color, c.light, 8, 24)
  },
  shake: shakeTarget(0.4, 0.75),
}

/** Puño en píxel (palma y nudillos), de `scale` veces su tamaño. */
function fist(paint: Painter, center: Point, scale: number, color: string, light: string): void {
  const s = Math.max(1, Math.round(scale))
  const rows = ['.####.', '######', '######', '######', '.####.']
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) if (row[x] === '#') paint.dot(center.x + (x - 3) * s, center.y + (y - 2) * s, s, y === 0 ? light : color)
  })
}

/** Puñetazo: un puño que se acerca creciendo y golpea. */
const punch: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const approach = phase(progress, 0.05, 0.4)
    if (progress < 0.45) fist(paint, c.target, 1 + approach * 3, c.color, c.light)
    burst(paint, c.target, phase(progress, 0.4, 0.85), c.color, c.light, 8, 28)
  },
  shake: shakeTarget(0.4, 0.75, 3),
}

/** Bota en píxel. */
function boot(paint: Painter, center: Point, size: number, color: string, light: string): void {
  const rows = ['..##..', '..##..', '..##..', '..###.', '.#####', '######']
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) if (row[x] === '#') paint.dot(center.x + (x - 3) * size, center.y + (y - 3) * size, size, y < 2 ? light : color)
  })
}

/** Patada: un pie que entra en barrido desde un lado y golpea. */
const kick: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const sweep = phase(progress, 0.05, 0.4)
    if (progress < 0.45) boot(paint, { x: c.target.x - 40 * (1 - sweep), y: c.target.y + 10 - 10 * sweep }, 3, c.color, c.light)
    burst(paint, c.target, phase(progress, 0.4, 0.85), c.color, c.light, 8, 26)
  },
  shake: shakeTarget(0.4, 0.75, 3),
}

/** Corte: tres tajos en diagonal, uno tras otro. */
const slash: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, k * 0.12, k * 0.12 + 0.3)
      if (t <= 0 || progress > 0.8) continue
      const offset = (k - 1) * 10
      beam(paint, { x: c.target.x - 22 + offset, y: c.target.y - 24 }, { x: c.target.x + 18 + offset, y: c.target.y + 22 }, t, '#f8f8f8', c.light, 3)
    }
  },
  shake: shakeTarget(0.2, 0.7),
}

/** Ataque especial: una bola con estela va del usuario al objetivo y estalla. */
const shot: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const travel = phase(progress, 0.05, 0.55)
    if (inPhase(progress, 0.05, 0.55)) {
      for (let i = 0; i < 4; i += 1) orb(paint, lerpPoint(c.user, c.target, Math.max(0, travel - i * 0.06)), 8 - i * 2, i === 0 ? c.color : c.dark, c.light)
    }
    burst(paint, c.target, phase(progress, 0.55, 0.95), c.color, c.light, 10, 32)
  },
  shake: shakeTarget(0.55, 0.9),
}

/** Sube características (Maquinación, Danza Dragón…): un aura del color del tipo late alrededor del usuario. Las flechas van con el mensaje («ha subido»). */
const boost: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, k * 0.2, k * 0.2 + 0.5)
      if (t > 0 && t < 1) ring(paint, c.user, 30 - t * 18, k % 2 ? c.light : c.color, 3, 18, progress * 4)
    }
    if (inPhase(progress, 0.6, 0.8)) orb(paint, c.user, 8, c.light, '#ffffff')
  },
}

/** Baja características del rival (Encanto, Chirrido…): ondas del color del tipo van del usuario al objetivo. Las flechas van con el mensaje («ha bajado»). */
const drop: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    for (let k = 0; k < 4; k += 1) {
      const t = phase(progress, k * 0.1, k * 0.1 + 0.55)
      if (t <= 0 || t >= 1) continue
      const at = lerpPoint(c.user, c.target, t)
      for (let i = -2; i <= 2; i += 1) paint.dot(at.x + i * 3, at.y + Math.abs(i) * 3 - 3, 3, k % 2 ? c.light : c.color)
    }
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Flecha en píxel de 6 de alto, hacia arriba (`up`) o hacia abajo. */
function arrow(paint: Painter, at: Point, up: boolean, color: string): void {
  for (let k = 0; k < 6; k += 1) {
    const y = up ? at.y + k : at.y - k
    paint.dot(at.x - k, y, 3, color)
    paint.dot(at.x + k, y, 3, color)
  }
}

/** Ha subido una característica: flechas rojas que suben por el Pokémon (con el mensaje). */
const statUp: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    for (let i = 0; i < 5; i += 1) {
      const t = (progress * 1.6 + i * 0.2) % 1
      arrow(paint, { x: c.target.x - 28 + i * 14, y: c.target.y + 22 - t * 50 }, true, t < 0.6 ? '#f85848' : '#f8a888')
    }
  },
}

/** Ha bajado una característica: flechas azules que caen sobre el Pokémon (con el mensaje). */
const statDown: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    for (let i = 0; i < 5; i += 1) {
      const t = (progress * 1.6 + i * 0.2) % 1
      arrow(paint, { x: c.target.x - 28 + i * 14, y: c.target.y - 28 + t * 50 }, false, t < 0.6 ? '#4890f8' : '#98c0f8')
    }
  },
}

/** Provoca un estado: anillos del color del tipo que se cierran sobre el objetivo. */
const status: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.15, i * 0.15 + 0.6)
      if (t > 0 && t < 1) ring(paint, c.target, 38 * (1 - t) + 6, i % 2 ? c.light : c.color, 3, 16, progress * 6)
    }
  },
}

/** Recupera PS: cruces verdes que suben y brillan alrededor del usuario. */
const heal: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 12)
    for (let i = 0; i < 6; i += 1) {
      const t = (progress + seeds[i]) % 1
      const x = c.user.x - 28 + seeds[i + 6] * 56
      const y = c.user.y + 20 - t * 46
      const color = t < 0.5 ? '#78f878' : '#c8f8c8'
      paint.dot(x - 3, y, 3, color)
      paint.dot(x + 3, y, 3, color)
      paint.dot(x, y - 3, 3, color)
      paint.dot(x, y + 3, 3, color)
      paint.dot(x, y, 3, color)
    }
  },
}

/** Protección: un escudo hexagonal que aparece y brilla delante del usuario. */
const protect: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const grow = phase(progress, 0, 0.35)
    const radius = 14 + 24 * grow
    const color = Math.floor(progress * 10) % 2 ? '#78f8f8' : '#48d848'
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2
      const b = ((i + 1) / 6) * Math.PI * 2
      const from = { x: c.user.x + Math.cos(a) * radius, y: c.user.y + Math.sin(a) * radius }
      const to = { x: c.user.x + Math.cos(b) * radius, y: c.user.y + Math.sin(b) * radius }
      beam(paint, from, to, 1, color, '#f8f8f8', 3)
    }
  },
}

/** Sustituto: una nube de humo blanca sobre el usuario. */
const substitute: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 20)
    const t = phase(progress, 0, 0.8)
    for (let i = 0; i < 10; i += 1) {
      const angle = seeds[i] * Math.PI * 2
      const distance = 8 + seeds[i + 10] * 26 * t
      orb(paint, { x: c.user.x + Math.cos(angle) * distance, y: c.user.y + Math.sin(angle) * distance }, 6, t < 0.6 ? '#f8f8f8' : '#c0c0c8', '#ffffff')
    }
  },
}

/** Centro del sol de Día Soleado: arriba a la izquierda, medio fuera de la pantalla, para que los rayos crucen el campo en diagonal. */
const SUN = { x: 14, y: 8 }
const SUN_COLORS = { core: '#f8f8d8', glow: '#f8d850', ray: '#f8f0b0', rayEdge: '#f8c840' }

/**
 * Día Soleado: un sol que asoma por la esquina y haces de luz que bajan en diagonal sobre el campo, crecen y laten antes de apagarse
 * (Jose, 30/10/2026: con puntos que caían parecía que llovía fuego).
 */
function sunRays(paint: Painter, progress: number, random: () => number, screenWidth: number, screenHeight: number): void {
  const grow = phase(progress, 0, 0.4)
  const fade = 1 - phase(progress, 0.8, 1)
  if (fade <= 0) return
  const rays = 6
  for (let i = 0; i < rays; i += 1) {
    // De casi horizontal a casi vertical, hacia abajo a la derecha; cada haz late con su propio desfase.
    const angle = 0.18 + (i / (rays - 1)) * 1.15
    const pulse = 0.85 + 0.15 * Math.sin(progress * 16 + i * 1.7)
    const length = (screenWidth + 24) * grow * pulse * fade
    const width = i % 2 === 0 ? 5 : 3
    for (let distance = 14; distance < length; distance += 3) {
      // Macizo cerca del sol y punteado hacia la punta: la luz se difumina.
      if (distance > length * 0.65 && Math.floor(distance / 3) % 2 === 1) continue
      const x = SUN.x + Math.cos(angle) * distance
      const y = SUN.y + Math.sin(angle) * distance
      if (x > screenWidth || y > screenHeight) break
      paint.dot(x - width / 2, y - width / 2, width, distance < length * 0.4 ? SUN_COLORS.ray : SUN_COLORS.rayEdge)
    }
  }
  // Destellos sueltos dentro del cono de luz.
  for (let i = 0; i < 10; i += 1) {
    const angle = 0.18 + random() * 1.15
    const distance = 40 + random() * (screenWidth - 56) * grow
    const sparkle = { x: SUN.x + Math.cos(angle) * distance, y: SUN.y + Math.sin(angle) * distance }
    if ((i + Math.floor(progress * 12)) % 3 === 0 && sparkle.x < screenWidth && sparkle.y < screenHeight) paint.dot(sparkle.x, sparkle.y, 2, '#ffffff')
  }
  orb(paint, SUN, Math.round(9 + 5 * grow), SUN_COLORS.glow, SUN_COLORS.core)
  orb(paint, SUN, Math.round(5 + 3 * grow), SUN_COLORS.core, '#ffffff')
}

/** Clima genérico (los cuatro climas tienen la suya propia): partículas por toda la pantalla, del color del tipo. */
const weather: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 60)
    const field = fieldHeight(c, 150)
    for (let i = 0; i < 30; i += 1) {
      const x = (seeds[i] * c.width + progress * 120) % c.width
      const y = (seeds[i + 30] * field + progress * 260) % field
      if (c.type === 'Water') {
        paint.dot(x, y, 1, c.light)
        paint.dot(x - 1, y + 2, 1, c.light)
        paint.dot(x - 2, y + 4, 1, c.light)
      } else paint.dot(x, y, 3, i % 2 ? c.light : c.color)
    }
  },
}

/** Trampas en el campo rival (Púas, Rocas…): piezas que caen y se quedan bajo el objetivo. */
const hazard: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let i = 0; i < 5; i += 1) {
      const t = phase(progress, i * 0.08, i * 0.08 + 0.5)
      const x = c.target.x - 30 + i * 15
      const ground = c.target.y + 30
      const y = lerp(c.target.y - 60, ground, t * t)
      orb(paint, { x, y }, 5, c.color, c.light)
    }
  },
}

/** Pantallas (Reflejo, Pantalla de Luz, Viento Afín): un muro translúcido del color del tipo delante del usuario. */
const screen: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.4)
    const height = Math.round(60 * t)
    const x = c.user.x + 34
    for (let y = 0; y < height; y += 4) paint.dot(x + ((y / 4) % 2), c.user.y - 30 + y, 4, y % 8 ? c.color : c.light)
  },
}

/** Otros de estado sobre uno mismo o sobre el rival: destellos del color del tipo. */
const sparkleOn = (who: 'user' | 'target'): Effect => ({
  duration: 650,
  draw(paint, progress, c) {
    const center = who === 'user' ? c.user : c.target
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 8; i += 1) {
      const blink = (progress * 3 + seeds[i]) % 1
      if (blink > 0.5) continue
      const x = center.x - 28 + seeds[i + 8] * 56
      const y = center.y - 24 + seeds[(i + 3) % 16] * 48
      paint.dot(x, y - 3, 3, c.light)
      paint.dot(x, y + 3, 3, c.light)
      paint.dot(x - 3, y, 3, c.light)
      paint.dot(x + 3, y, 3, c.light)
      paint.dot(x, y, 3, c.color)
    }
  },
})

export const GENERIC_EFFECTS: Record<FxKind, Effect> = {
  hit,
  bite,
  punch,
  kick,
  slash,
  shot,
  boost,
  drop,
  status,
  heal,
  protect,
  substitute,
  weather,
  hazard,
  screen,
  self: sparkleOn('user'),
  foe: sparkleOn('target'),
}

// ---------- especiales por tipo (no todo son bolas) ----------

/** Rombo en píxel (hojas, cristales, gemas). */
function diamond(paint: Painter, center: Point, radius: number, color: string, light: string): void {
  for (let y = -radius; y <= radius; y += 2) {
    const half = radius - Math.abs(y)
    for (let x = -half; x <= half; x += 2) paint.dot(center.x + x, center.y + y, 2, y < 0 ? light : color)
  }
}

/** Punto del recorrido usuario -> objetivo, con un arco hacia arriba de `lift` píxeles. */
const along = (c: FxContext, t: number, lift = 0): Point => {
  const point = lerpPoint(c.user, c.target, t)
  return { x: point.x, y: point.y - Math.sin(t * Math.PI) * lift }
}

/** Fuego: un chorro de llamas que ondean (no bolas) y llamaradas sobre el objetivo. */
const fireSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const head = phase(progress, 0.05, 0.55)
    for (let i = 0; i < 18; i += 1) {
      const t = head - i * 0.035
      if (t <= 0 || progress > 0.75) continue
      const point = along(c, t)
      const flicker = Math.sin(progress * 40 + i) * 3
      const size = 3 + ((i + Math.floor(progress * 20)) % 3)
      paint.dot(point.x, point.y + flicker, size, i % 3 === 0 ? '#f8e050' : i % 3 === 1 ? '#f88830' : '#e04020')
    }
    const flames = phase(progress, 0.5, 1)
    if (flames > 0 && flames < 1) {
      for (let i = 0; i < 5; i += 1) {
        const x = c.target.x - 20 + i * 10
        const height = 10 + ((i * 7 + Math.floor(progress * 24)) % 9)
        for (let y = 0; y < height; y += 3) paint.dot(x + Math.sin(y + progress * 30), c.target.y + 18 - y - flames * 10, 3, y > height - 4 ? '#f8e050' : '#f07030')
      }
    }
  },
  shake: shakeTarget(0.5, 0.9),
}

/** Agua: un chorro ondulante y salpicaduras. */
const waterSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    beam(paint, c.user, c.target, phase(progress, 0.05, 0.5), c.color, c.light, 5, 4)
    shards(paint, c.target, phase(progress, 0.5, 1), seedsFor(c, 16), c.light, 30)
  },
  shake: shakeTarget(0.5, 0.85),
}

/** Planta: hojas que vuelan girando hasta el objetivo. */
const grassSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 6; i += 1) {
      const t = phase(progress, i * 0.07, i * 0.07 + 0.55)
      if (t <= 0 || t >= 1) continue
      const point = along(c, t, 16 + i * 4)
      diamond(paint, { x: point.x, y: point.y + Math.sin(t * 12 + i) * 6 }, 4, c.color, c.light)
    }
  },
  shake: shakeTarget(0.55, 0.9),
}

/** Eléctrico: un rayo en zigzag del usuario al objetivo y chispas. */
const electricSpecial: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    if (inPhase(progress, 0.05, 0.6) && Math.floor(progress * 24) % 3 !== 0) {
      const segments = 8
      let from = c.user
      for (let i = 1; i <= segments; i += 1) {
        const base = lerpPoint(c.user, c.target, i / segments)
        const to = i === segments ? c.target : { x: base.x, y: base.y + (i % 2 ? -10 : 10) }
        beam(paint, from, to, 1, c.color, c.light, 3)
        from = to
      }
    }
    burst(paint, c.target, phase(progress, 0.4, 0.8), c.color, c.light, 8, 22)
  },
  shake: shakeTarget(0.35, 0.8),
}

/** Hielo: cristales que vuelan y estallan en esquirlas. */
const iceSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.08, i * 0.08 + 0.45)
      if (t > 0 && t < 1) diamond(paint, along(c, t, 6), 5, c.color, '#f8f8f8')
    }
    shards(paint, c.target, phase(progress, 0.55, 1), seedsFor(c, 18), c.light, 34)
  },
  shake: shakeTarget(0.55, 0.9),
}

/** Psíquico (genérico): ondas que viajan del usuario al objetivo. */
const psychicSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.55)
      if (t > 0 && t < 1) ring(paint, along(c, t), 6 + t * 10, i % 2 ? c.light : c.color, 3, 12)
    }
  },
  shake: (progress) => (inPhase(progress, 0.6, 0.95) ? { who: 'target', dx: Math.round(Math.sin(progress * 24) * 3), dy: 0 } : null),
}

/** Fantasma: sombras ondulantes que rodean al objetivo y se le meten dentro. */
const ghostSpecial: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 + progress * 6
      const radius = 40 * (1 - phase(progress, 0.2, 0.85)) + 4
      const point = { x: c.target.x + Math.cos(angle) * radius, y: c.target.y + Math.sin(angle) * radius * 0.6 }
      for (let k = 0; k < 3; k += 1) paint.dot(point.x - k * 2, point.y + Math.sin(progress * 20 + k) * 2, 4 - k, k ? c.dark : c.color)
    }
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Siniestro: ondas oscuras que salen del usuario y alcanzan al objetivo. */
const darkSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.55)
      if (t > 0 && t < 1) ring(paint, along(c, t), 6 + t * 14, i % 2 ? c.dark : c.color, 2, 14, i)
    }
  },
  shake: shakeTarget(0.45, 0.85),
}

/** Dragón: dos llamas que se retuercen en espiral hasta el objetivo. */
const dragonSpecial: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const head = phase(progress, 0.05, 0.6)
    for (let i = 0; i < 14; i += 1) {
      const t = head - i * 0.03
      if (t <= 0 || progress > 0.8) continue
      const point = along(c, t)
      const twist = Math.sin(t * 18) * 8
      paint.dot(point.x, point.y + twist, 4, c.color)
      paint.dot(point.x, point.y - twist, 3, c.light)
    }
    burst(paint, c.target, phase(progress, 0.6, 1), c.color, c.light, 10, 28)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Veneno: borbotones de lodo que caen en arco y salpican. */
const poisonSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.08, i * 0.08 + 0.5)
      if (t > 0 && t < 1) orb(paint, along(c, t, 30), 4 + (i % 2), c.color, c.light)
    }
    shards(paint, c.target, phase(progress, 0.55, 1), seedsFor(c, 14), c.color, 26)
  },
  shake: shakeTarget(0.55, 0.9),
}

/** Volador: ráfagas de viento en arco que cruzan hasta el objetivo. */
const flyingSpecial: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.5)
      if (t <= 0 || t >= 1) continue
      const center = along(c, t, 10)
      for (let k = -3; k <= 3; k += 1) paint.dot(center.x + k * 3, center.y - Math.abs(k) * k * 0.6 + k * 2, 2, k % 2 ? c.light : '#f8f8f8')
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), c.light, '#f8f8f8', 6, 22)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Bicho: un enjambre de puntos que zumba hasta el objetivo. */
const bugSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 24)
    for (let i = 0; i < 12; i += 1) {
      const t = phase(progress, seeds[i] * 0.3, seeds[i] * 0.3 + 0.55)
      if (t <= 0 || t >= 1) continue
      const point = along(c, t)
      paint.dot(point.x + Math.sin(progress * 50 + i) * 8, point.y + Math.cos(progress * 43 + i) * 8 + (seeds[i + 12] - 0.5) * 16, 3, i % 2 ? c.color : c.light)
    }
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Tierra: el suelo estalla bajo el objetivo y lanza terrones. */
const groundSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const t = phase(progress, 0.15, 0.85)
    if (t <= 0 || t >= 1) return
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 8; i += 1) {
      const x = c.target.x - 26 + seeds[i] * 52
      const height = (0.4 + seeds[i + 8]) * 46 * Math.sin(t * Math.PI)
      orb(paint, { x, y: c.target.y + 26 - height }, 4, c.color, c.light)
    }
  },
  shake: (progress) => (inPhase(progress, 0.15, 0.85) ? { who: 'target', dx: 0, dy: Math.round(Math.sin(progress * 60) * 2) } : null),
}

/** Roca: gemas o piedras que vuelan en arco y golpean. */
const rockSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.5)
      if (t > 0 && t < 1) diamond(paint, along(c, t, 20), 6, c.color, c.light)
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), c.color, c.light, 8, 24)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Lucha: un aura de energía que se carga en el usuario y sale disparada. */
const fightingSpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const charge = phase(progress, 0, 0.3)
    const center = lerpPoint(c.user, c.target, phase(progress, 0.3, 0.65))
    if (progress < 0.65) {
      orb(paint, center, 5 + Math.round(charge * 3), c.color, c.light)
      ring(paint, center, 12, c.light, 2, 10, progress * 14)
    }
    burst(paint, c.target, phase(progress, 0.65, 1), c.color, c.light, 10, 30)
  },
  shake: shakeTarget(0.65, 0.95),
}

/** Acero: un destello metálico en haz recto y chispas brillantes. */
const steelSpecial: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    if (progress < 0.65) beam(paint, c.user, c.target, phase(progress, 0.05, 0.45), '#f8f8f8', c.color, 5)
    burst(paint, c.target, phase(progress, 0.45, 0.85), '#f8f8f8', c.light, 12, 26)
  },
  shake: shakeTarget(0.45, 0.8),
}

/** Estrella de cinco puntas en píxel. */
function star(paint: Painter, center: Point, radius: number, color: string): void {
  for (let arm = 0; arm < 5; arm += 1) {
    const angle = -Math.PI / 2 + (arm / 5) * Math.PI * 2
    for (let r = 0; r <= radius; r += 2) paint.dot(center.x + Math.cos(angle) * r, center.y + Math.sin(angle) * r, 3, color)
  }
}

/** Normal: estrellas que salen del usuario hacia el objetivo. */
const normalSpecial: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.5)
      if (t > 0 && t < 1) star(paint, along(c, t, 8), 7, i % 2 ? c.light : '#f8f8c8')
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), c.color, c.light, 8, 24)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Ataques especiales: cada tipo con su forma (decisión de Jose: no todo son bolas). La bola genérica queda para tipos desconocidos. */
/** Hada: un rastro de destellos rosas y blancos que centellean hasta el objetivo (los especiales de Hada del Árbol, 10/12/2026). */
const fairySpecial: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 5; i += 1) {
      const t = phase(progress, i * 0.08, i * 0.08 + 0.5)
      if (t <= 0 || t >= 1) continue
      const at = along(c, t, 12 + (i % 2) * 10)
      if ((Math.floor(progress * 20) + i) % 3) star(paint, at, 4, i % 2 ? c.light : '#f8f8f8')
      else paint.dot(at.x - 1, at.y - 1, 3, c.color)
    }
    burst(paint, c.target, phase(progress, 0.55, 0.95), c.color, '#f8f8f8', 8, 26)
  },
  shake: shakeTarget(0.55, 0.85),
}

export const SPECIAL_BY_TYPE: Record<string, Effect> = {
  Fairy: fairySpecial,
  Fire: fireSpecial,
  Water: waterSpecial,
  Grass: grassSpecial,
  Electric: electricSpecial,
  Ice: iceSpecial,
  Psychic: psychicSpecial,
  Ghost: ghostSpecial,
  Dark: darkSpecial,
  Dragon: dragonSpecial,
  Poison: poisonSpecial,
  Flying: flyingSpecial,
  Bug: bugSpecial,
  Ground: groundSpecial,
  Rock: rockSpecial,
  Fighting: fightingSpecial,
  Steel: steelSpecial,
  Normal: normalSpecial,
}

// ---------- propias (los 20 movimientos más usados entre rivales y pool del jugador) ----------

/** Terremoto: la pantalla entera tiembla y se levanta polvo del suelo. */
const earthquake: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 40)
    for (let i = 0; i < 20; i += 1) {
      const t = (progress * 2 + seeds[i]) % 1
      paint.dot(seeds[i + 20] * c.width, fieldHeight(c, 140) - t * 30, 4, i % 2 ? c.color : c.light)
    }
  },
  shake: (progress) => (progress < 0.9 ? { who: 'screen', dx: Math.round(Math.sin(progress * 70) * 3), dy: Math.round(Math.cos(progress * 55)) } : null),
}

/** Roca Afilada: rocas puntiagudas que salen del suelo bajo el objetivo. */
const stoneedge: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.35)
      const x = c.target.x - 27 + i * 18
      const base = c.target.y + 30
      const height = Math.round(44 * t * (i % 2 ? 0.8 : 1))
      for (let y = 0; y < height; y += 2) {
        const half = Math.max(1, Math.round(((height - y) / height) * 7))
        for (let k = -half; k <= half; k += 2) paint.dot(x + k, base - y, 3, y > height - 8 ? c.light : c.color)
      }
    }
  },
  shake: shakeTarget(0.35, 0.75),
}

/** Psíquico: ondas rosas concéntricas sobre el objetivo, que se balancea. */
const psychic: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = (progress * 2 + i * 0.25) % 1
      ring(paint, c.target, 8 + t * 40, i % 2 ? c.light : c.color, 3, 20, i)
    }
  },
  shake: (progress) => (progress < 0.9 ? { who: 'target', dx: Math.round(Math.sin(progress * 24) * 3), dy: 0 } : null),
}

/** Onda Certera: una gran bola de energía que crece en el usuario y sale disparada. */
const focusblast: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const charge = phase(progress, 0, 0.35)
    const travel = phase(progress, 0.35, 0.7)
    const center = lerpPoint(c.user, c.target, travel)
    if (progress < 0.7) orb(paint, center, Math.round(6 + 10 * charge), '#f8a830', '#f8f080')
    burst(paint, c.target, phase(progress, 0.7, 1), '#f8a830', '#f8f080', 12, 38)
  },
  shake: shakeTarget(0.7, 0.95, 3),
}

/** Avalancha: rocas que caen desde arriba sobre el objetivo. */
const rockslide: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 5; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.4)
      if (t <= 0 || t >= 1) continue
      orb(paint, { x: c.target.x - 30 + i * 15, y: lerp(-12, c.target.y + 8, t * t) }, 7, c.color, c.light)
    }
  },
  shake: shakeTarget(0.3, 0.85),
}

/** Rayo Hielo: un haz en zigzag hasta el objetivo y cristales de hielo. */
const icebeam: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    beam(paint, c.user, c.target, phase(progress, 0.05, 0.5), c.color, '#f8f8f8', 4, 4)
    const seeds = seedsFor(c, 12)
    shards(paint, c.target, phase(progress, 0.5, 1), seeds, c.light, 20)
  },
  shake: shakeTarget(0.5, 0.85),
}

/** Rayo: un relámpago en zigzag cae del cielo sobre el objetivo y deslumbra. */
const thunderbolt: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    if (!inPhase(progress, 0.1, 0.75) || Math.floor(progress * 20) % 3 === 0) return
    let x = c.target.x
    for (let y = 0; y < c.target.y; y += 8) {
      const next = x + (Math.floor(y / 8) % 2 ? 8 : -8)
      beam(paint, { x, y }, { x: next, y: y + 8 }, 1, '#f8e030', '#f8f8a8', 4)
      x = next
    }
    burst(paint, c.target, phase(progress, 0.3, 0.75), '#f8e030', '#f8f8a8', 8, 26)
  },
  shake: shakeTarget(0.3, 0.8),
}

/** Danza Espada: dos espadas que giran alrededor del usuario. */
const swordsdance: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let k = 0; k < 2; k += 1) {
      const angle = progress * Math.PI * 4 + k * Math.PI
      const hilt = { x: c.user.x + Math.cos(angle) * 26, y: c.user.y + Math.sin(angle) * 14 }
      const tip = { x: hilt.x, y: hilt.y - 26 }
      beam(paint, hilt, tip, 1, '#d0d0e0', '#ffffff', 3)
      paint.dot(hilt.x - 4, hilt.y, 3, '#b07830')
      paint.dot(hilt.x + 4, hilt.y, 3, '#b07830')
      paint.dot(hilt.x, hilt.y + 3, 3, '#b07830')
    }
  },
}

/** Bola Sombra: una bola oscura con partículas que giran, va al objetivo y estalla. */
const shadowball: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const travel = phase(progress, 0.1, 0.6)
    if (progress < 0.6) {
      const center = lerpPoint(c.user, c.target, travel)
      orb(paint, center, 9, '#583878', '#9870c8')
      ring(paint, center, 13, '#9870c8', 3, 6, progress * 20)
    }
    burst(paint, c.target, phase(progress, 0.6, 1), '#583878', '#9870c8', 10, 34)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Poder Oculto: orbes del color del tipo giran alrededor del usuario y salen hacia el objetivo. */
const hiddenpower: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const gather = phase(progress, 0, 0.45)
    const travel = phase(progress, 0.45, 0.85)
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2 + progress * 8
      const around = { x: c.user.x + Math.cos(angle) * 30 * (1 - gather * 0.6), y: c.user.y + Math.sin(angle) * 18 * (1 - gather * 0.6) }
      const point = travel > 0 ? lerpPoint(around, c.target, travel) : around
      if (progress < 0.85) orb(paint, point, 4, c.color, c.light)
    }
    burst(paint, c.target, phase(progress, 0.85, 1), c.color, c.light)
  },
  shake: shakeTarget(0.85, 1),
}

/** Trampa Rocas: rocas que flotan girando alrededor del objetivo. */
const stealthrock: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const appear = phase(progress, 0, 0.3)
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2 + progress * 5
      orb(paint, { x: c.target.x + Math.cos(angle) * 36 * appear, y: c.target.y + 6 + Math.sin(angle) * 14 * appear }, 5, c.color, c.light)
    }
  },
}

/** Ida y Vuelta: el usuario tiembla al salir y un corte verde cruza al objetivo. */
const uturn: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const t = phase(progress, 0.25, 0.65)
    if (t > 0 && t < 1) {
      const from = { x: c.target.x - 26, y: c.target.y - 26 }
      beam(paint, from, { x: c.target.x + 26, y: c.target.y + 26 }, t, c.color, c.light, 5)
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), c.color, c.light, 6, 24)
  },
  shake: (progress) => (progress < 0.25 ? { who: 'user', dx: Math.round(Math.sin(progress * 80) * 2), dy: 0 } : shakeTarget(0.6, 0.9)(progress)),
}

/** Llamarada: una estrella de fuego de cinco brazos se abre sobre el objetivo. */
const fireblast: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const travel = phase(progress, 0.05, 0.4)
    if (progress < 0.4) orb(paint, lerpPoint(c.user, c.target, travel), 7, '#f87830', '#f8d050')
    const t = phase(progress, 0.4, 0.95)
    if (t > 0 && t < 1) {
      for (let arm = 0; arm < 5; arm += 1) {
        const angle = -Math.PI / 2 + (arm / 5) * Math.PI * 2
        const tip = { x: c.target.x + Math.cos(angle) * 38 * t, y: c.target.y + Math.sin(angle) * 38 * t }
        beam(paint, c.target, tip, 1, '#f85820', '#f8d050', 6)
      }
    }
  },
  shake: shakeTarget(0.45, 0.95, 3),
}

/** Hidrobomba: un chorro grueso de agua con gotas. */
const hydropump: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.6)
    beam(paint, c.user, c.target, t, c.color, c.light, 7, 3)
    const seeds = seedsFor(c, 16)
    shards(paint, c.target, phase(progress, 0.55, 1), seeds, c.light, 36)
  },
  shake: shakeTarget(0.5, 0.9),
}

/** Golpe Bajo: dos golpes rápidos y oscuros en diagonal sobre el objetivo. */
const suckerpunch: Effect = {
  duration: 600,
  draw(paint, progress, c) {
    for (let k = 0; k < 2; k += 1) {
      const t = phase(progress, k * 0.25, k * 0.25 + 0.3)
      if (t <= 0 || t >= 1) continue
      const dir = k ? -1 : 1
      beam(paint, { x: c.target.x - 24 * dir, y: c.target.y - 24 }, { x: c.target.x + 24 * dir, y: c.target.y + 24 }, t, '#504050', '#9888a8', 5)
    }
  },
  shake: shakeTarget(0.2, 0.7),
}

/** Tóxico: burbujas moradas que suben del objetivo. */
const toxic: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 8; i += 1) {
      const t = (progress * 1.5 + seeds[i]) % 1
      orb(paint, { x: c.target.x - 28 + seeds[i + 8] * 56, y: c.target.y + 26 - t * 52 }, 3 + (i % 2) * 3, '#a040a0', '#d888d8')
    }
  },
}

/** Fuerza Bruta: dos impactos fuertes con anillo de choque. */
const superpower: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let k = 0; k < 2; k += 1) {
      const t = phase(progress, 0.15 + k * 0.3, 0.45 + k * 0.3)
      if (t > 0 && t < 1) ring(paint, c.target, 8 + t * 34, k ? c.light : c.color, 4, 22)
      if (t > 0 && t < 0.4) orb(paint, c.target, 12, c.light, '#ffffff')
    }
  },
  shake: shakeTarget(0.15, 0.85, 3),
}

/** Puño Hielo: un puñetazo y cristales de hielo que salen despedidos. */
const icepunch: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    if (inPhase(progress, 0.1, 0.35)) orb(paint, c.target, 11, c.light, '#ffffff')
    const seeds = seedsFor(c, 20)
    shards(paint, c.target, phase(progress, 0.3, 0.95), seeds, c.color, 38)
    burst(paint, c.target, phase(progress, 0.25, 0.7), c.color, '#f8f8f8', 6, 26)
  },
  shake: shakeTarget(0.25, 0.7),
}

// ---------- propias, segunda tanda (los 20 siguientes por uso, 22/10/2026) ----------

/** Enfado: llamas del color del tipo se levantan del usuario, que tiembla de rabia, y caen tres golpes sobre el objetivo. */
const outrage: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 24)
    if (progress < 0.45) {
      for (let i = 0; i < 12; i += 1) {
        const t = (progress * 3 + seeds[i]) % 1
        paint.dot(c.user.x - 26 + seeds[i + 12] * 52, c.user.y + 22 - t * 44, 3 + (i % 2), t < 0.5 ? c.color : c.light)
      }
    }
    for (let k = 0; k < 3; k += 1) {
      const center = { x: c.target.x + (k - 1) * 14, y: c.target.y + (k % 2 ? -10 : 6) }
      burst(paint, center, phase(progress, 0.45 + k * 0.15, 0.7 + k * 0.15), c.color, c.light, 8, 20)
    }
  },
  shake: (progress) => (progress < 0.45 ? { who: 'user', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : shakeTarget(0.45, 0.95, 3)(progress)),
}

/** Triturar: unas fauces grandes y oscuras muerden dos veces. */
const crunch: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let k = 0; k < 2; k += 1) {
      const t = phase(progress, k * 0.35, k * 0.35 + 0.3)
      if (t > 0 && t < 1) jaws(paint, c.target, Math.min(1, t * 1.4), 4, k ? c.light : '#e8e0f0')
    }
    const seeds = seedsFor(c, 16)
    shards(paint, c.target, phase(progress, 0.65, 1), seeds, c.color, 30)
  },
  shake: shakeTarget(0.25, 0.9, 3),
}

/** A Bocajarro: una ráfaga de puños y patadas por todo el objetivo. */
const closecombat: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 8; i += 1) {
      if (!inPhase(progress, i * 0.1, i * 0.1 + 0.16)) continue
      const at = { x: c.target.x - 22 + seeds[i] * 44, y: c.target.y - 20 + seeds[i + 8] * 40 }
      if (i % 2) boot(paint, at, 2, c.color, c.light)
      else fist(paint, at, 2, c.color, c.light)
      ring(paint, at, 12, '#f8f8f8', 2, 10)
    }
  },
  shake: shakeTarget(0.05, 0.9, 3),
}

/** Tierra Viva: el suelo se agrieta bajo el objetivo y sale una columna de energía. */
const earthpower: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const base = c.target.y + 30
    const crack = phase(progress, 0, 0.35)
    for (let i = 0; i < Math.round(crack * 8); i += 1) {
      paint.dot(c.target.x + i * 4, base + (i % 2 ? 1 : -1), 2, c.dark)
      paint.dot(c.target.x - i * 4, base + (i % 2 ? -1 : 1), 2, c.dark)
    }
    const rise = phase(progress, 0.35, 0.8)
    if (rise > 0 && progress < 0.9) {
      for (let x = -12; x <= 12; x += 4) {
        const height = Math.round(70 * rise * (1 - Math.abs(x) / 24))
        for (let y = 0; y < height; y += 4) paint.dot(c.target.x + x, base - y, 4, (y / 4 + Math.floor(progress * 20)) % 3 ? c.color : c.light)
      }
    }
  },
  shake: shakeTarget(0.35, 0.85, 3),
}

/** Copo de nieve: una cruz con aspas. */
function snowflake(paint: Painter, center: Point, color: string): void {
  paint.dot(center.x, center.y, 2, '#ffffff')
  for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2]]) paint.dot(center.x + dx, center.y + dy, 1, color)
}

/** Ventisca: un temporal de nieve cruza la pantalla hacia el objetivo y lo cubre. */
const blizzard: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 80)
    const dir = c.target.x > c.user.x ? 1 : -1
    for (let i = 0; i < 40; i += 1) {
      const t = (progress * 1.5 + seeds[i]) % 1
      const x = dir > 0 ? t * (c.width + 8) - 4 : c.width + 4 - t * (c.width + 8)
      const y = seeds[i + 40] * fieldHeight(c, 150) + Math.sin(t * 9 + i) * 6
      snowflake(paint, { x, y }, i % 3 ? c.light : c.color)
    }
    if (progress > 0.5 && progress < 0.95) orb(paint, c.target, 10 + Math.round(phase(progress, 0.5, 0.8) * 6), c.light, '#ffffff')
  },
  shake: shakeTarget(0.5, 0.95),
}

/** Respiro: plumas que caen meciéndose sobre el usuario y un brillo verde de curación. */
const roost: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 12)
    for (let i = 0; i < 6; i += 1) {
      const t = phase(progress, seeds[i] * 0.3, seeds[i] * 0.3 + 0.6)
      if (t <= 0 || t >= 1) continue
      const x = c.user.x - 24 + seeds[i + 6] * 48 + Math.sin(t * 8) * 6
      const y = c.user.y - 50 + t * 70
      for (let k = 0; k < 4; k += 1) paint.dot(x + k * 2 * (Math.sin(t * 8) > 0 ? 1 : -1), y + k, 2, k === 0 ? '#b0a090' : '#f8f8f0')
    }
    const glow = phase(progress, 0.55, 1)
    if (glow > 0 && glow < 1) ring(paint, c.user, 10 + glow * 22, glow < 0.5 ? '#78f878' : '#c8f8c8', 3, 14, progress * 4)
  },
}

/** Escaldar: un chorro de agua hirviendo en arco y vapor que sube del objetivo. */
const scald: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const head = phase(progress, 0.05, 0.5)
    for (let i = 0; i < 12; i += 1) {
      const t = head - i * 0.04
      if (t <= 0 || progress > 0.65) continue
      const point = along(c, t, 22)
      paint.dot(point.x, point.y, 4, i % 3 ? c.color : c.light)
    }
    const seeds = seedsFor(c, 16)
    const steam = phase(progress, 0.45, 1)
    if (steam > 0 && steam < 1) {
      for (let i = 0; i < 8; i += 1) {
        const t = (steam + seeds[i] * 0.5) % 1
        orb(paint, { x: c.target.x - 20 + seeds[i + 8] * 40, y: c.target.y + 10 - t * 40 }, 3 + Math.round(t * 2), '#e0e8f0', '#ffffff')
      }
    }
  },
  shake: shakeTarget(0.45, 0.8),
}

/** Paz Mental: ondas en elipse que suben despacio desde la cabeza del usuario. */
const calmmind: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = (progress * 1.2 + i / 3) % 1
      const center = { x: c.user.x, y: c.user.y - 18 - t * 26 }
      for (let k = 0; k < 18; k += 1) {
        const angle = (k / 18) * Math.PI * 2
        paint.dot(center.x + Math.cos(angle) * (8 + t * 20), center.y + Math.sin(angle) * (3 + t * 6), 2, t < 0.5 ? c.color : c.light)
      }
    }
  },
}

/** Gigadrenado: orbes verdes salen del objetivo y vuelven en arco al usuario, que brilla. */
const gigadrain: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    for (let i = 0; i < 6; i += 1) {
      const t = phase(progress, 0.1 + i * 0.06, 0.55 + i * 0.06)
      if (t <= 0 || t >= 1) continue
      orb(paint, along({ ...c, user: c.target, target: c.user }, t, (i % 2 ? 1 : -1) * 18), 4, c.color, c.light)
    }
    const glow = phase(progress, 0.7, 1)
    if (glow > 0 && glow < 1) ring(paint, c.user, 8 + glow * 18, c.light, 3, 14)
  },
}

/** Retribución: un corazón sobre el usuario y una estrella que estalla en el objetivo. */
const returnFx: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    if (progress < 0.4) {
      const lift = phase(progress, 0, 0.4) * 10
      for (const [row, line] of ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].entries()) {
        for (let x = 0; x < line.length; x += 1) if (line[x] === '#') paint.dot(c.user.x - 10 + x * 3, c.user.y - 44 - lift + row * 3, 3, row === 0 ? '#f8b0c8' : '#f86890')
      }
    }
    const t = phase(progress, 0.4, 0.9)
    if (t > 0 && t < 1) star(paint, c.target, 6 + t * 18, t < 0.5 ? '#f8f8c8' : c.light)
    burst(paint, c.target, phase(progress, 0.45, 0.95), c.color, '#f8f8c8', 8, 30)
  },
  shake: shakeTarget(0.4, 0.85),
}

/** Tijera X: dos tajos que se cruzan en X y un destello en el cruce. */
const xscissor: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.4)
    if (t > 0 && progress < 0.7) {
      beam(paint, { x: c.target.x - 26, y: c.target.y - 26 }, { x: c.target.x + 26, y: c.target.y + 26 }, t, c.color, c.light, 4)
      beam(paint, { x: c.target.x + 26, y: c.target.y - 26 }, { x: c.target.x - 26, y: c.target.y + 26 }, t, c.color, c.light, 4)
    }
    if (inPhase(progress, 0.4, 0.6)) orb(paint, c.target, 9, '#f8f8f8', '#ffffff')
    burst(paint, c.target, phase(progress, 0.45, 0.9), c.color, c.light, 4, 34)
  },
  shake: shakeTarget(0.35, 0.8),
}

/** Corpulencia: el usuario se hincha y salen de él pulsos naranjas (las flechas, con el mensaje). */
const bulkup: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, k * 0.25, k * 0.25 + 0.35)
      if (t > 0 && t < 1) ring(paint, c.user, 14 + t * 22, k % 2 ? '#f8c060' : '#f88830', 3, 18)
    }
  },
  shake: (progress) => (inPhase(progress, 0.1, 0.8) ? { who: 'user', dx: 0, dy: Math.round(Math.sin(progress * 40) * 2) } : null),
}

/** Rayo Señal: un haz de luces de colores que parpadean hasta el objetivo. */
const signalbeam: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const colors = ['#f85050', '#f8e050', '#50d850', '#5090f8']
    const t = phase(progress, 0.05, 0.5)
    if (progress < 0.75) {
      const length = Math.hypot(c.target.x - c.user.x, c.target.y - c.user.y)
      const steps = Math.floor((length * t) / 5)
      for (let i = 0; i <= steps; i += 1) {
        const point = lerpPoint(c.user, c.target, (i * 5) / length)
        paint.dot(point.x - 2, point.y - 2, 5, colors[(i + Math.floor(progress * 16)) % colors.length])
      }
    }
    for (let i = 0; i < 4; i += 1) burst(paint, c.target, phase(progress, 0.5 + i * 0.05, 0.85 + i * 0.03), colors[i], '#ffffff', 4, 20 + i * 4)
  },
  shake: shakeTarget(0.45, 0.85),
}

/** Llama fatua: una lengua de fuego pequeña que parpadea. */
function wisp(paint: Painter, center: Point, frame: number, color: string, light: string): void {
  const rows = frame % 2 ? ['..#..', '.##..', '.###.', '#####', '.###.'] : ['..#..', '..##.', '.###.', '#####', '.###.']
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) if (row[x] === '#') paint.dot(center.x + (x - 2) * 2, center.y + (y - 3) * 2, 2, y < 2 ? light : color)
  })
}

/** Fuego Fatuo: tres llamas azuladas flotan ondulando hasta el objetivo y lo rodean. */
const willowisp: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const frame = Math.floor(progress * 16)
    const travel = phase(progress, 0, 0.5)
    const orbit = phase(progress, 0.5, 1)
    for (let i = 0; i < 3; i += 1) {
      let point: Point
      if (orbit === 0) {
        const base = along(c, Math.max(0, travel - i * 0.08))
        point = { x: base.x, y: base.y + Math.sin(travel * 14 + i * 2) * 8 }
      } else {
        const angle = orbit * Math.PI * 3 + (i / 3) * Math.PI * 2
        point = { x: c.target.x + Math.cos(angle) * 28, y: c.target.y + Math.sin(angle) * 12 }
      }
      if (progress < 0.95) wisp(paint, point, frame + i, '#5878f0', '#a8c8f8')
    }
  },
}

/** Megacuerno: un cuerno enorme carga desde el usuario y embiste al objetivo. */
const megahorn: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const travel = phase(progress, 0.05, 0.5)
    if (progress < 0.55) {
      const tip = lerpPoint(c.user, c.target, travel)
      const length = Math.hypot(c.target.x - c.user.x, c.target.y - c.user.y)
      const ux = (c.target.x - c.user.x) / length
      const uy = (c.target.y - c.user.y) / length
      for (let k = 0; k < 10; k += 1) {
        const back = { x: tip.x - ux * k * 3, y: tip.y - uy * k * 3 }
        const half = Math.round(k / 2)
        for (let w = -half; w <= half; w += 1) paint.dot(back.x - uy * w * 2, back.y + ux * w * 2, 3, k < 3 ? '#f8f8f0' : c.light)
      }
    }
    burst(paint, c.target, phase(progress, 0.5, 0.95), c.color, c.light, 12, 36)
  },
  shake: shakeTarget(0.5, 0.9, 4),
}

/** Voltio Cruel: el usuario se carga de chispas y una corriente envuelve al objetivo; el usuario acusa el retroceso. */
const wildcharge: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    if (progress < 0.4 && Math.floor(progress * 24) % 2) {
      for (let i = 0; i < 8; i += 1) paint.dot(c.user.x - 24 + seeds[i] * 48, c.user.y - 22 + seeds[i + 8] * 44, 3, i % 2 ? c.light : '#f8f8f8')
    }
    const t = phase(progress, 0.4, 0.8)
    if (t > 0 && t < 1 && Math.floor(progress * 20) % 3) {
      let from = { x: c.target.x + 30, y: c.target.y }
      for (let k = 1; k <= 12; k += 1) {
        const angle = (k / 12) * Math.PI * 2
        const radius = k % 2 ? 22 : 32
        const to = { x: c.target.x + Math.cos(angle) * radius, y: c.target.y + Math.sin(angle) * radius * 0.7 }
        beam(paint, from, to, 1, c.color, c.light, 3)
        from = to
      }
    }
  },
  shake: (progress) => (progress < 0.4 ? null : progress < 0.8 ? shakeTarget(0.4, 0.8, 3)(progress) : progress < 0.95 ? { who: 'user', dx: Math.round(Math.sin(progress * 80) * 2), dy: 0 } : null),
}

/** Acróbata: estelas blancas que cruzan el objetivo en todas direcciones, muy rápidas. */
const acrobatics: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let k = 0; k < 5; k += 1) {
      const t = phase(progress, k * 0.13, k * 0.13 + 0.22)
      if (t <= 0 || t >= 1) continue
      const angle = k * 2.3
      const from = { x: c.target.x + Math.cos(angle) * 34, y: c.target.y + Math.sin(angle) * 26 }
      const to = { x: c.target.x - Math.cos(angle) * 34, y: c.target.y - Math.sin(angle) * 26 }
      beam(paint, from, to, t, '#f8f8f8', c.light, 3)
    }
    burst(paint, c.target, phase(progress, 0.7, 1), c.color, c.light, 6, 22)
  },
  shake: shakeTarget(0.1, 0.9),
}

/** Onda Trueno: una onda eléctrica débil llega al objetivo y lo deja rodeado de chispas que crepitan. */
const thunderwave: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.08, i * 0.08 + 0.45)
      if (t > 0 && t < 1) ring(paint, along(c, t), 6 + i * 3, i % 2 ? c.light : c.color, 2, 12, progress * 10)
    }
    if (progress > 0.5 && progress < 0.95 && Math.floor(progress * 20) % 2) {
      const seeds = seedsFor(c, 12)
      for (let i = 0; i < 6; i += 1) {
        const angle = seeds[i] * Math.PI * 2
        const from = { x: c.target.x + Math.cos(angle) * 18, y: c.target.y + Math.sin(angle) * 18 }
        beam(paint, from, { x: from.x + 5, y: from.y + 5 }, 1, c.color, c.light, 2)
        beam(paint, { x: from.x + 5, y: from.y + 5 }, { x: from.x, y: from.y + 10 }, 1, c.color, c.light, 2)
      }
    }
  },
}

/** Media luna de aire: arco de puntos orientado hacia donde vuela. */
function crescent(paint: Painter, center: Point, heading: number, radius: number, color: string, light: string): void {
  for (let k = -3; k <= 3; k += 1) {
    const angle = heading + k * 0.35
    paint.dot(center.x + Math.cos(angle) * radius, center.y + Math.sin(angle) * radius, Math.abs(k) < 2 ? 3 : 2, Math.abs(k) < 2 ? light : color)
  }
}

/** Tajo Aéreo: medias lunas de aire cortante vuelan hacia el objetivo. */
const airslash: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.12, i * 0.12 + 0.45)
      if (t > 0 && t < 1) crescent(paint, along(c, t, (i - 1) * 12), heading, 12, c.color, '#f8f8f8')
    }
    burst(paint, c.target, phase(progress, 0.55, 0.95), c.color, '#f8f8f8', 6, 24)
  },
  shake: shakeTarget(0.5, 0.9),
}

/** Cascada: una columna de agua cae sobre el objetivo y salpica. */
const waterfall: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const fall = phase(progress, 0.05, 0.4)
    const end = phase(progress, 0.45, 0.65)
    if (progress < 0.65) {
      const bottom = lerp(-10, c.target.y + 10, fall)
      const top = lerp(-10, c.target.y + 10, end)
      for (let y = top; y < bottom; y += 4) {
        for (let x = -10; x <= 10; x += 5) paint.dot(c.target.x + x + (Math.floor(y / 4) % 2), y, 4, (Math.floor(y / 4) + x / 5 + Math.floor(progress * 20)) % 3 ? c.color : c.light)
      }
    }
    const seeds = seedsFor(c, 20)
    shards(paint, { x: c.target.x, y: c.target.y + 10 }, phase(progress, 0.35, 0.95), seeds, c.light, 34)
  },
  shake: shakeTarget(0.35, 0.8, 3),
}

// ---------- tercera tanda (las 20 siguientes por uso, 23/10/2026, acordada con Jose) ----------

/** Centro de la pantalla de arriba: los movimientos de campo (Danza Lluvia, Espacio Raro) no van sobre nadie. */
const fieldCenter = (c: FxContext): Point => ({ x: c.width / 2, y: fieldHeight(c, 80) })

/** Mofa: una vena de enfado roja late sobre el objetivo, que se agita. */
const taunt: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    if (progress > 0.92) return
    // Vena de enfado: cuatro ganchos en cruz, que laten.
    const pulse = Math.floor(progress * 8) % 2
    const at = { x: c.target.x + 16, y: c.target.y - 32 }
    const reach = 8 + pulse * 3
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      for (let k = 3; k <= reach; k += 2) paint.dot(at.x + dx * k, at.y + dy * 3, 3, '#e82838')
      for (let k = 3; k <= reach; k += 2) paint.dot(at.x + dx * 3, at.y + dy * k, 3, k + 2 > reach ? '#f8a0a0' : '#e82838')
    }
  },
  shake: (progress) => (inPhase(progress, 0.15, 0.85) ? { who: 'target', dx: 0, dy: Math.round(Math.sin(progress * 50) * 2) } : null),
}

/** Surf: una ola entra por la izquierda, barre el campo y rompe sobre el objetivo. */
const surf: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const front = lerp(-8, c.width + 8, phase(progress, 0.05, 0.8))
    const fade = phase(progress, 0.8, 1)
    if (fade >= 1) return
    for (let x = -8; x < front; x += 4) {
      const crest = Math.sin(x * 0.09 + progress * 14) * 6
      const height = 34 - fade * 30 + (front - x < 30 ? (front - x) * 0.6 : 18)
      for (let y = 0; y < height; y += 4) paint.dot(x, c.target.y + 40 - y + crest, 4, y + 4 >= height ? '#f8f8f8' : y > height - 10 ? c.light : c.color)
    }
  },
  shake: shakeTarget(0.45, 0.85, 3),
}

/** Psicocarga: bloques psíquicos aparecen alrededor del objetivo y chocan contra él. */
const psyshock: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const close = phase(progress, 0.3, 0.6)
    for (let i = 0; i < 6; i += 1) {
      if (progress < i * 0.04) continue
      const angle = (i / 6) * Math.PI * 2 + progress * 2
      const radius = 40 * (1 - close) + 6
      const at = { x: c.target.x + Math.cos(angle) * radius, y: c.target.y + Math.sin(angle) * radius * 0.8 }
      if (progress < 0.62) for (let y = -4; y <= 4; y += 2) for (let x = -4; x <= 4; x += 2) paint.dot(at.x + x, at.y + y, 2, Math.abs(x) === 4 || Math.abs(y) === 4 ? c.color : c.light)
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), c.color, c.light, 10, 28)
  },
  shake: shakeTarget(0.6, 0.9, 3),
}

/** Divide Dolor: un orbe sale de cada uno, se cruzan a medio camino y llegan al otro; los dos se estremecen. */
const painsplit: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const t = phase(progress, 0.1, 0.75)
    if (t > 0 && t < 1) {
      orb(paint, along(c, t, 18), 5, '#a070d0', '#e0c8f8')
      orb(paint, along(c, 1 - t, -18), 5, '#a070d0', '#e0c8f8')
    }
    if (inPhase(progress, 0.4, 0.5)) orb(paint, lerpPoint(c.user, c.target, 0.5), 9, '#e0c8f8', '#ffffff')
    const glow = phase(progress, 0.75, 1)
    if (glow > 0 && glow < 1) {
      ring(paint, c.user, 8 + glow * 18, '#c8a0f0', 2, 12)
      ring(paint, c.target, 8 + glow * 18, '#c8a0f0', 2, 12)
    }
  },
  shake: (progress) => (inPhase(progress, 0.75, 0.95) ? { who: 'screen', dx: Math.round(Math.sin(progress * 80) * 2), dy: 0 } : null),
}

/** Hierba Lazo: hierba que brota a los pies del objetivo, se enrosca y lo derriba. */
const grassknot: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const grow = phase(progress, 0.05, 0.45)
    const tighten = phase(progress, 0.45, 0.7)
    if (progress < 0.85) {
      for (let i = 0; i < 7; i += 1) {
        const x = c.target.x - 24 + i * 8
        const height = grow * (14 + (i % 3) * 6)
        for (let y = 0; y < height; y += 3) {
          const bend = Math.sin(y * 0.3 + i) * 3 + (x < c.target.x ? 1 : -1) * tighten * y * 0.5
          paint.dot(x + bend, c.target.y + 30 - y, 3, y + 3 >= height ? c.light : c.color)
        }
      }
    }
    burst(paint, { x: c.target.x, y: c.target.y + 20 }, phase(progress, 0.65, 0.95), c.color, c.light, 6, 22)
  },
  shake: (progress) => (inPhase(progress, 0.65, 0.9) ? { who: 'target', dx: 0, dy: Math.round(phase(progress, 0.65, 0.9) < 0.5 ? 3 : 1) } : null),
}

/** Voltiocambio: una bola eléctrica golpea al objetivo y una chispa vuelve al usuario (que se retira). */
const voltswitch: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const go = phase(progress, 0.05, 0.4)
    if (go > 0 && go < 1) {
      const at = along(c, go, 10)
      orb(paint, at, 6, '#f8e030', '#f8f8a8')
      for (let k = 0; k < 4; k += 1) paint.dot(at.x + Math.cos(progress * 30 + k * 1.6) * 10, at.y + Math.sin(progress * 30 + k * 1.6) * 10, 2, '#f8f8a8')
    }
    burst(paint, c.target, phase(progress, 0.4, 0.7), '#f8e030', '#f8f8a8', 8, 24)
    const back = phase(progress, 0.6, 0.95)
    if (back > 0 && back < 1) beam(paint, c.target, c.user, back, '#f8e030', '#f8f8a8', 2, 5)
  },
  shake: shakeTarget(0.4, 0.7),
}

/** Lanzallamas: un chorro de fuego continuo que se ensancha al llegar y envuelve al objetivo. */
const flamethrower: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const head = phase(progress, 0.05, 0.4)
    const tail = phase(progress, 0.6, 0.85)
    const length = Math.hypot(c.target.x - c.user.x, c.target.y - c.user.y)
    for (let d = tail * length; d < head * length; d += 4) {
      const t = d / length
      const point = lerpPoint(c.user, c.target, t)
      const width = 2 + Math.round(t * 4)
      for (let w = -width; w <= width; w += 3) {
        const flicker = Math.sin(d * 0.4 + progress * 50 + w) * 2
        paint.dot(point.x + flicker, point.y + w, 3, Math.abs(w) < 2 ? '#f8e050' : Math.abs(w) < 5 ? '#f88830' : '#e04020')
      }
    }
    const engulf = phase(progress, 0.4, 0.95)
    if (engulf > 0 && engulf < 1) {
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2 + progress * 6
        paint.dot(c.target.x + Math.cos(angle) * 18, c.target.y + Math.sin(angle) * 14 - engulf * 6, 4, i % 2 ? '#f8e050' : '#f07030')
      }
    }
  },
  shake: shakeTarget(0.4, 0.9),
}

/** Danza Lluvia: nubes oscuras arriba y lluvia que cae en diagonal por todo el campo. */
const raindance: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 80)
    const clouds = phase(progress, 0, 0.3)
    for (let i = 0; i < Math.ceil(c.width / 32); i += 1) orb(paint, { x: 16 + i * 32, y: -6 + clouds * 14 + (i % 2) * 4 }, 9, '#586070', '#8890a0')
    const rain = phase(progress, 0.2, 1)
    if (rain <= 0) return
    const fall = fieldHeight(c, 170)
    const drops = Math.round((40 * c.width) / 256)
    for (let i = 0; i < drops; i += 1) {
      const x = (seeds[i % 40] * (c.width + 24) + rain * 60 + Math.floor(i / 40) * 37) % (c.width + 8)
      const y = 14 + ((seeds[(i % 40) + 40] * fall + rain * 420) % fall)
      for (let k = 0; k < 3; k += 1) paint.dot(x - k, y + k * 2, 1, '#a8c8f8')
    }
  },
}

/** Pájaro Osado: el usuario se lanza envuelto en un aura azul con alas abiertas y embiste; el retroceso lo sacude también. */
const bravebird: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.5)
    if (t > 0 && t < 1) {
      const at = along(c, t, 6)
      const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
      orb(paint, at, 10, '#4870f0', '#c8d8f8')
      for (const side of [-1, 1]) crescent(paint, { x: at.x - Math.cos(heading) * 8, y: at.y + side * 10 }, heading + Math.PI + side * 0.9, 16, '#4870f0', '#f8f8f8')
      for (let k = 1; k < 5; k += 1) paint.dot(at.x - Math.cos(heading) * k * 8, at.y - Math.sin(heading) * k * 8, 3, k % 2 ? '#88a8f8' : '#f8f8f8')
    }
    burst(paint, c.target, phase(progress, 0.5, 0.9), '#4870f0', '#f8f8f8', 10, 30)
  },
  shake: (progress) =>
    inPhase(progress, 0.5, 0.75) ? { who: 'target', dx: Math.round(Math.sin(progress * 90) * 3), dy: 0 } : inPhase(progress, 0.75, 0.9) ? { who: 'user', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : null,
}

/** Somnífero: polvo azul verdoso que cae en nube sobre el objetivo. */
const sleeppowder: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 48)
    for (let i = 0; i < 24; i += 1) {
      const t = phase(progress, seeds[i] * 0.35, seeds[i] * 0.35 + 0.6)
      if (t <= 0 || t >= 1) continue
      const x = c.target.x - 26 + seeds[i + 24] * 52 + Math.sin(t * 9 + i) * 4
      const y = c.target.y - 50 + t * 70
      paint.dot(x, y, 2, i % 3 ? '#68c8a8' : '#c8f8e8')
    }
  },
}

/** Descanso: el usuario se echa a dormir (zetas) y una luz verde lo cura. */
const rest: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.15, i * 0.15 + 0.55)
      if (t > 0 && t < 1) sleepZ(paint, { x: c.user.x + 10 + t * 16, y: c.user.y - 24 - t * 24 }, 2 + Math.round(t), '#f8f8f8')
    }
    const glow = phase(progress, 0.5, 1)
    if (glow > 0 && glow < 1) ring(paint, c.user, 10 + glow * 20, glow < 0.5 ? '#78f878' : '#c8f8c8', 3, 14, progress * 3)
  },
}

/** Hipnosis: ondas en anillo salen del usuario y se cierran sobre el objetivo, que se balancea. */
const hypnosis: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.55)
      if (t <= 0 || t >= 1) continue
      ring(paint, along(c, t), 6 + Math.sin(t * Math.PI) * 10, i % 2 ? '#c878e8' : '#f8c8f8', 2, 14, t * 3)
    }
  },
  shake: (progress) => (inPhase(progress, 0.6, 0.95) ? { who: 'target', dx: Math.round(Math.sin(progress * 14) * 3), dy: 0 } : null),
}

/** Púas: puñados de púas vuelan en arco y se clavan en el suelo del rival. */
const spikes: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.55)
      if (t <= 0) continue
      const landing = { x: c.target.x - 30 + i * 20, y: c.target.y + 30 }
      const at = t >= 1 ? landing : { x: lerp(c.user.x, landing.x, t), y: lerp(c.user.y, landing.y, t) - Math.sin(t * Math.PI) * 40 }
      // Abrojo: una púa alta en el centro y dos más bajas a los lados.
      for (let k = 0; k < 3; k += 1) paint.dot(at.x - 3, at.y - k * 3, 3, k === 2 ? '#e8e0c8' : '#a09078')
      paint.dot(at.x - 8, at.y, 3, '#a09078')
      paint.dot(at.x + 2, at.y, 3, '#a09078')
    }
  },
}

/** Espacio Raro: una cuadrícula rosa se despliega por todo el campo y se tuerce. */
const trickroom: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    const center = fieldCenter(c)
    const open = phase(progress, 0, 0.4)
    const fade = phase(progress, 0.8, 1)
    if (fade >= 1) return
    const half = { x: 120 * open, y: 70 * open }
    const twist = Math.sin(progress * Math.PI) * 6
    for (let k = -4; k <= 4; k += 1) {
      for (let s = -1; s <= 1; s += 0.08) {
        const color = (k + Math.floor(progress * 10)) % 2 ? '#f878c8' : '#f8c8e8'
        paint.dot(center.x + (k / 4) * half.x + s * twist, center.y + s * half.y, 2, color)
        paint.dot(center.x + s * half.x, center.y + (k / 4) * half.y + s * twist, 2, color)
      }
    }
  },
}

/** Puño Drenaje: un puño verde golpea y orbes de energía vuelven al usuario. */
const drainpunch: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const approach = phase(progress, 0.05, 0.35)
    if (progress < 0.4) fist(paint, c.target, 1 + approach * 3, '#58c058', '#b8f8a8')
    burst(paint, c.target, phase(progress, 0.35, 0.6), '#58c058', '#b8f8a8', 8, 24)
    for (let i = 0; i < 5; i += 1) {
      const t = phase(progress, 0.5 + i * 0.06, 0.8 + i * 0.04)
      if (t > 0 && t < 1) orb(paint, along({ ...c, user: c.target, target: c.user }, t, 14 + i * 4), 3, '#78f878', '#e0f8e0')
    }
  },
  shake: shakeTarget(0.35, 0.6, 3),
}

/** Tajo Umbrío: un tajo oscuro en media luna cruza al objetivo de un solo golpe. */
const nightslash: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0.1, 0.45)
    if (t > 0 && progress < 0.6) {
      for (let k = 0; k < Math.floor(t * 20); k += 1) {
        const angle = -2.6 + k * 0.13
        for (const [radius, size, color] of [[34, 5, '#483858'], [30, 3, '#c8b8e8']] as const) {
          paint.dot(c.target.x + 12 + Math.cos(angle) * radius, c.target.y + 10 + Math.sin(angle) * radius, size, color)
        }
      }
    }
    burst(paint, c.target, phase(progress, 0.45, 0.85), '#483858', '#c8b8e8', 8, 26)
  },
  shake: shakeTarget(0.4, 0.75, 3),
}

/** Recuperación: destellos de luz convergen en el usuario, que brilla. */
const recover: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const gather = phase(progress, 0, 0.6)
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2 + progress * 3
      const radius = 40 * (1 - gather) + 4
      if (gather < 1) star(paint, { x: c.user.x + Math.cos(angle) * radius, y: c.user.y + Math.sin(angle) * radius }, 3, i % 2 ? '#f8f8c8' : '#c8f8c8')
    }
    const glow = phase(progress, 0.55, 1)
    if (glow > 0 && glow < 1) orb(paint, c.user, Math.round(4 + glow * 12), glow < 0.5 ? '#c8f8c8' : '#78f878', '#ffffff')
  },
}

/** Giro Bola: una rueda de acero girando rueda hasta el objetivo y lo golpea. */
const gyroball: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.5)
    if (t > 0 && t < 1) {
      const at = along(c, t, 4)
      ring(paint, at, 15, '#a0a8b8', 4, 16, progress * 25)
      ring(paint, at, 11, '#d8e0e8', 2, 12, -progress * 25)
      for (let k = 0; k < 4; k += 1) {
        const angle = progress * 25 + (k / 4) * Math.PI * 2
        beam(paint, at, { x: at.x + Math.cos(angle) * 12, y: at.y + Math.sin(angle) * 12 }, 1, '#d8e0e8', '#f8f8f8', 3)
      }
    }
    burst(paint, c.target, phase(progress, 0.5, 0.9), '#a0a8b8', '#f8f8f8', 8, 28)
  },
  shake: shakeTarget(0.5, 0.85, 3),
}

/** Trueno: un rayo enorme cae del cielo sobre el objetivo, con destellos, y retumba toda la pantalla. */
const thunder: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const strike = inPhase(progress, 0.15, 0.7) && Math.floor(progress * 24) % 4 !== 0
    if (strike) {
      let x = c.target.x
      for (let y = -8; y < c.target.y; y += 10) {
        const next = x + (Math.floor(y / 10) % 2 ? 12 : -12)
        beam(paint, { x, y }, { x: next, y: y + 10 }, 1, '#f8e030', '#f8f8f8', 6)
        if (Math.floor(y / 10) % 3 === 1) beam(paint, { x: next, y: y + 10 }, { x: next + 16, y: y + 24 }, 1, '#f8e030', '#f8f8a8', 3)
        x = next
      }
    }
    if (inPhase(progress, 0.15, 0.25)) orb(paint, c.target, 16, '#f8f8a8', '#ffffff')
    burst(paint, c.target, phase(progress, 0.3, 0.85), '#f8e030', '#f8f8a8', 12, 36)
  },
  shake: (progress) => (inPhase(progress, 0.2, 0.8) ? { who: 'screen', dx: Math.round(Math.sin(progress * 70) * 2), dy: Math.round(Math.cos(progress * 55) * 2) } : null),
}

/** Cabezazo Zen: el usuario se rodea de un aura psíquica y embiste de cabeza; estalla en estrellas rosas. */
const zenheadbutt: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const charge = phase(progress, 0, 0.25)
    if (charge > 0 && charge < 1) ring(paint, c.user, 22 - charge * 10, '#f878c8', 3, 14, progress * 8)
    const t = phase(progress, 0.25, 0.55)
    if (t > 0 && t < 1) {
      const at = along(c, t, 8)
      ring(paint, at, 10, '#f878c8', 3, 12, progress * 10)
      orb(paint, at, 4, '#f8c8e8', '#ffffff')
    }
    const hit = phase(progress, 0.55, 0.95)
    if (hit > 0 && hit < 1) for (let i = 0; i < 5; i += 1) star(paint, { x: c.target.x + Math.cos(i * 1.26) * hit * 30, y: c.target.y + Math.sin(i * 1.26) * hit * 24 }, 4, i % 2 ? '#f878c8' : '#f8c8e8')
  },
  shake: shakeTarget(0.55, 0.85, 3),
}

// ---------- cuarta tanda (30/10/2026): climas y los 20 movimientos más usados que iban con la genérica ----------

/** Día Soleado: el sol con sus rayos (`sunRays`), sin depender del tipo (también cuando lo pone Sequía). */
const sunnyday: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    sunRays(paint, progress, c.random, c.width, c.height)
  },
}

/** Tormenta Arena: ráfagas de arena que cruzan la pantalla en horizontal, ondulando, con polvo suelto. */
const sandstorm: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 90)
    const fade = 1 - phase(progress, 0.85, 1)
    if (fade <= 0) return
    const colors = ['#d8b070', '#b08848', '#f0d898']
    const gusts = Math.round((44 * c.width) / 256)
    for (let i = 0; i < gusts; i += 1) {
      const seed = seeds[i % 44] + Math.floor(i / 44) * 0.37
      const x = (seed * (c.width + 44) + progress * 520) % (c.width + 44) - 22
      const y = seeds[(i % 44) + 44] * fieldHeight(c, 176) + Math.sin(progress * 14 + i) * 5
      // Racha: de cuatro a seis cuadros en fila, el de delante más claro.
      const length = 4 + (i % 3)
      for (let k = 0; k < length; k += 1) if (x - k * 4 > -8 && x - k * 4 < c.width + 4) paint.dot(x - k * 4, y + k * 0.5, 3, k === 0 ? colors[2] : colors[i % 2])
    }
    // Polvo: bandas punteadas que velan el campo.
    for (let band = 0; band < Math.round((5 * c.height) / 192); band += 1) {
      const y = 20 + band * 34 + Math.sin(progress * 6 + band) * 4
      for (let x = (progress * 200 + band * 13) % 8; x < c.width; x += 8) paint.dot(x, y + ((x / 8) % 2) * 2, 2, colors[1])
    }
  },
}

/** Granizo: nubes grises y bolas de hielo que caen en diagonal y rebotan en destellos al llegar abajo. */
const hail: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 60)
    const clouds = phase(progress, 0, 0.3)
    for (let i = 0; i < Math.ceil(c.width / 32); i += 1) orb(paint, { x: 16 + i * 32, y: -6 + clouds * 14 + (i % 2) * 4 }, 9, '#9098a8', '#c8d0e0')
    const fall = phase(progress, 0.2, 1)
    if (fall <= 0) return
    const stones = Math.round((28 * c.width) / 256)
    for (let i = 0; i < stones; i += 1) {
      const t = (fall * 1.6 + seeds[i % 28] + Math.floor(i / 28) * 0.43) % 1
      const x = (seeds[(i % 28) + 28] * (c.width - 16) + t * 30 + Math.floor(i / 28) * 53) % (c.width - 6)
      const y = 12 + t * fieldHeight(c, 168)
      if (t > 0.92) {
        // Rebote: un destello en cruz donde cae.
        for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3]]) paint.dot(x + dx, y + dy, 1, '#ffffff')
        continue
      }
      paint.dot(x, y, 4, '#e0f0f8')
      paint.dot(x + 2, y + 2, 2, '#88b8e0')
      paint.dot(x, y, 1, '#ffffff')
    }
  },
}

/** Danza Dragón: dos llamas, morada y roja, suben en espiral alrededor del usuario. */
const dragondance: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    for (let i = 0; i < 26; i += 1) {
      const t = i / 26
      const angle = t * Math.PI * 2.5 + progress * 14
      for (const [side, color, light] of [[1, '#7038f8', '#b8a0f8'], [-1, '#e84830', '#f8b070']] as const) {
        const x = c.user.x + Math.cos(angle) * (14 + t * 14) * side
        const y = c.user.y + 14 - t * 70 * phase(progress, 0, 0.3)
        paint.dot(x - 2, y - 2, t < 0.6 ? 5 : 3, Math.sin(angle) * side > 0 ? light : color)
      }
    }
  },
}

/** Llamas que suben alrededor de un punto (puños y golpes de fuego). */
function flames(paint: Painter, center: Point, t: number, seeds: readonly number[]): void {
  if (t <= 0 || t >= 1) return
  for (let i = 0; i < 8; i += 1) {
    const x = center.x - 22 + seeds[i] * 44
    const y = center.y + 10 - t * (24 + seeds[i + 8] * 18)
    paint.dot(x, y, 4, '#f87830')
    paint.dot(x + 1, y - 3, 2, '#f8d050')
  }
}

/** Puño Fuego: un puño en llamas que golpea; las llamas suben del objetivo. */
const firepunch: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    const approach = phase(progress, 0.05, 0.4)
    if (progress < 0.45) fist(paint, c.target, 1 + approach * 3, '#f87830', '#f8d050')
    burst(paint, c.target, phase(progress, 0.4, 0.75), '#f87830', '#f8d050', 8, 26)
    flames(paint, c.target, phase(progress, 0.45, 1), seeds)
  },
  shake: shakeTarget(0.4, 0.75, 3),
}

/** Rayos en zigzag que salen de un punto. */
function sparks(paint: Painter, center: Point, t: number, count = 6): void {
  if (t <= 0 || t >= 1) return
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + 0.3
    for (let k = 1; k <= 5; k += 1) {
      const r = k * 6 * t + 6
      const zig = k % 2 ? 3 : -3
      paint.dot(center.x + Math.cos(angle) * r - Math.sin(angle) * zig, center.y + Math.sin(angle) * r + Math.cos(angle) * zig, 2, k % 2 ? '#f8f080' : '#f8c818')
    }
  }
}

/** Puño Trueno: un puño eléctrico golpea y suelta rayos en zigzag. */
const thunderpunch: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const approach = phase(progress, 0.05, 0.4)
    if (progress < 0.45) fist(paint, c.target, 1 + approach * 3, '#f8c818', '#f8f080')
    sparks(paint, c.target, phase(progress, 0.4, 0.95))
  },
  shake: shakeTarget(0.4, 0.8, 3),
}

/** Machada: un puño enorme cae desde arriba sobre el objetivo y lo aplasta. */
const hammerarm: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const fall = phase(progress, 0.1, 0.5)
    if (progress < 0.55) fist(paint, { x: c.target.x, y: c.target.y - 60 + fall * 52 }, 5, '#c03028', '#f08070')
    burst(paint, { x: c.target.x, y: c.target.y + 10 }, phase(progress, 0.5, 0.85), '#c03028', '#f8f8f8', 6, 34)
  },
  shake: (progress) => (inPhase(progress, 0.5, 0.8) ? { who: 'target', dx: 0, dy: Math.round(Math.sin(progress * 80) * 3) } : null),
}

/** Patada Baja: un pie entra a ras de suelo en barrido y golpea los pies del objetivo. */
const lowkick: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const sweep = phase(progress, 0.05, 0.45)
    const dir = c.target.x > c.user.x ? 1 : -1
    if (progress < 0.5) boot(paint, { x: c.target.x - dir * (50 - sweep * 50), y: c.target.y + 14 }, 3, '#c03028', '#f08070')
    burst(paint, { x: c.target.x, y: c.target.y + 16 }, phase(progress, 0.45, 0.8), '#c03028', '#f8f8f8', 6, 20)
  },
  shake: shakeTarget(0.45, 0.75, 3),
}

/** Demolición: un canto de mano baja en vertical y el golpe agrieta el aire. */
const brickbreak: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const chop = phase(progress, 0.05, 0.4)
    if (progress < 0.45) {
      const top = c.target.y - 50 + chop * 40
      for (let y = 0; y < 26; y += 3) paint.dot(c.target.x - 3, top + y, 7, y < 6 ? '#f8f8f8' : '#e8c8a0')
    }
    const crack = phase(progress, 0.4, 0.85)
    if (crack > 0 && crack < 1) {
      for (const angle of [-2.4, -0.8, 0.6, 2.2]) {
        for (let r = 4; r < 4 + crack * 30; r += 3) paint.dot(c.target.x + Math.cos(angle + r * 0.04) * r, c.target.y + Math.sin(angle + r * 0.04) * r, 3, '#f8f8f8')
      }
    }
  },
  shake: shakeTarget(0.4, 0.75, 3),
}

/** Acua Cola: una cola de agua barre en arco al objetivo y salpica gotas. */
const aquatail: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    const swing = phase(progress, 0.05, 0.5)
    if (swing > 0 && swing < 1) {
      for (let k = 0; k < 4; k += 1) crescent(paint, c.target, -2.6 + (swing - k * 0.08) * 3.4, 26 - k * 2, '#5890f0', '#b8d8f8')
    }
    shards(paint, c.target, phase(progress, 0.45, 0.95), seeds, '#88b8f8')
  },
  shake: shakeTarget(0.45, 0.8),
}

/** Acua Jet: el usuario sale disparado dejando una estela de agua y choca contra el objetivo. */
const aquajet: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const dash = phase(progress, 0.05, 0.45)
    if (dash > 0 && dash < 1) {
      beam(paint, c.user, lerpPoint(c.user, c.target, dash), 1, '#5890f0', '#b8d8f8', 5, 2)
      orb(paint, lerpPoint(c.user, c.target, dash), 7, '#5890f0', '#e0f0f8')
    }
    burst(paint, c.target, phase(progress, 0.45, 0.85), '#5890f0', '#e0f0f8', 10, 28)
  },
  shake: shakeTarget(0.45, 0.8),
}

/** Bostezo: una burbuja sale del usuario, flota hasta el objetivo, crece y se rompe en una zeta. */
const yawn: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const float = phase(progress, 0.05, 0.6)
    if (progress < 0.65) {
      const at = along(c, float, 26)
      const bubble = { x: at.x, y: at.y + Math.sin(progress * 20) * 2 }
      ring(paint, bubble, 7 + float * 10, '#f8c8e8', 3, 18)
      paint.dot(bubble.x - 4 - float * 3, bubble.y - 4 - float * 3, 3, '#ffffff')
    }
    const pop = phase(progress, 0.6, 1)
    if (pop > 0 && pop < 1) sleepZ(paint, { x: c.target.x + 6, y: c.target.y - 34 - pop * 14 }, 3, '#f8f8f8')
  },
}

/** Pared de cristal delante del usuario: rombos que aparecen de abajo arriba y un brillo que la recorre. */
function wall(paint: Painter, c: FxContext, progress: number, color: string, light: string): void {
  const build = phase(progress, 0, 0.45)
  const fade = phase(progress, 0.85, 1)
  if (fade >= 1) return
  const dir = c.target.x > c.user.x ? 1 : -1
  const x0 = c.user.x + dir * 30
  const rows = Math.round(8 * build)
  const shine = (progress * 2.5) % 1
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const center = { x: x0 + col * 10 * dir - dir * row * 2, y: c.user.y + 16 - row * 9 }
      const lit = Math.abs(row / 8 - shine) < 0.15
      diamond(paint, center, 4, lit ? '#ffffff' : color, lit ? '#ffffff' : light)
    }
  }
}

/** Pantalla Luz: una pared amarilla de cristal se alza delante del usuario. */
const lightscreen: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    wall(paint, c, progress, '#f8d030', '#f8f0a0')
  },
}

/** Reflejo: una pared rosada de cristal se alza delante del usuario. */
const reflect: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    wall(paint, c, progress, '#f878b8', '#f8c8e0')
  },
}

/** Viento Afín: ráfagas verdes y blancas que soplan por el campo detrás del usuario hacia el rival. */
const tailwind: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 40)
    const dir = c.target.x > c.user.x ? 1 : -1
    for (let i = 0; i < 16; i += 1) {
      const t = (progress * 1.3 + seeds[i]) % 1
      const x = dir > 0 ? -10 + t * (c.width + 14) : c.width + 10 - t * (c.width + 14)
      const y = 20 + seeds[i + 20] * fieldHeight(c, 140) + Math.sin(t * 8 + i) * 6
      for (let k = 0; k < 5; k += 1) {
        const px = x - dir * k * 5
        if (px > -8 && px < c.width + 6) paint.dot(px, y - Math.sin((t + k * 0.05) * 8) * 2, 3, k < 2 ? '#f8f8f8' : '#98d8a8')
      }
    }
  },
}

/** Zumbido: ondas de sonido verdes, en arcos, del usuario al objetivo. */
const bugbuzz: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
    for (let k = 0; k < 5; k += 1) {
      const t = phase(progress, k * 0.08, k * 0.08 + 0.55)
      if (t <= 0 || t >= 1) continue
      crescent(paint, along(c, t), heading, 10 + t * 8, k % 2 ? '#a8b820' : '#d8e858', '#f8f8b0')
    }
  },
  shake: (progress) => (inPhase(progress, 0.5, 0.9) ? { who: 'target', dx: Math.round(Math.sin(progress * 120) * 2), dy: 0 } : null),
}

/** Pulso Umbrío: anillos oscuros, negros y morados, que salen del usuario y alcanzan al objetivo. */
const darkpulse: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let k = 0; k < 4; k += 1) {
      const t = phase(progress, k * 0.1, k * 0.1 + 0.6)
      if (t <= 0 || t >= 1) continue
      ring(paint, along(c, t), 8 + t * 6, k % 2 ? '#302838' : '#705898', 3, 14, progress * 6)
    }
  },
  shake: shakeTarget(0.55, 0.9),
}

/** Onda Ígnea: ondas de calor en zigzag cruzan el campo hacia el objetivo. */
const heatwave: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const dir = c.target.x > c.user.x ? 1 : -1
    for (let k = 0; k < 6; k += 1) {
      const t = phase(progress, k * 0.06, k * 0.06 + 0.6)
      if (t <= 0 || t >= 1) continue
      const at = lerpPoint(c.user, c.target, t)
      for (let s = -4; s <= 4; s += 1) paint.dot(at.x + Math.sin(s * 1.4 + progress * 20) * 3 * dir, at.y + s * 5, 3, Math.abs(s) % 2 ? '#f87830' : '#f8d050')
    }
  },
  shake: shakeTarget(0.6, 0.95),
}

/** Persecución: una sombra cruza rápido y tres zarpazos oscuros caen sobre el objetivo. */
const pursuit: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const dash = phase(progress, 0.05, 0.35)
    if (dash > 0 && dash < 1) orb(paint, lerpPoint(c.user, c.target, dash), 8, '#302838', '#705898')
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, 0.35 + k * 0.08, 0.6 + k * 0.08)
      if (t <= 0 || t >= 1) continue
      const from = { x: c.target.x - 18 + k * 12, y: c.target.y - 24 }
      beam(paint, from, { x: from.x - 10, y: from.y + 44 }, t, '#302838', '#a890d0', 4)
    }
  },
  shake: shakeTarget(0.4, 0.75),
}

/** Maquinación: un aura oscura gira alrededor de la cabeza del usuario y titilan destellos malvados. */
const nastyplot: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const head = { x: c.user.x, y: c.user.y - 30 }
    if (progress > 0.95) return
    ring(paint, head, 22 + Math.sin(progress * 10) * 3, '#705898', 3, 20, progress * 8)
    ring(paint, head, 13, '#302838', 3, 12, -progress * 10)
    if (Math.floor(progress * 10) % 2 === 0) {
      for (const dx of [-7, 7]) diamond(paint, { x: head.x + dx, y: head.y - 2 }, 3, '#e82838', '#f8a0a0')
    }
  },
}

/** Rompecoraza: el caparazón estalla en pedazos grises y queda un aura roja de fuerza. */
const shellsmash: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 24)
    if (progress < 0.25) ring(paint, c.user, 22, '#a8a8b8', 4, 18)
    shards(paint, c.user, phase(progress, 0.2, 0.75), seeds, '#a8a8b8', 50)
    const aura = phase(progress, 0.55, 1)
    if (aura > 0 && aura < 1) ring(paint, c.user, 26 - aura * 10, aura < 0.5 ? '#e83030' : '#f88870', 3, 20, progress * 5)
  },
  shake: (progress) => (inPhase(progress, 0.15, 0.3) ? { who: 'user', dx: Math.round(Math.sin(progress * 120) * 3), dy: 0 } : null),
}

/** Otra Vez: dos manos aplauden sobre el objetivo y salen notas. */
const encore: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    const clap = Math.abs(Math.sin(progress * Math.PI * 6))
    const at = { x: c.target.x, y: c.target.y - 38 }
    for (const side of [-1, 1]) {
      const x = at.x + side * (5 + clap * 12)
      for (let y = 0; y < 16; y += 3) paint.dot(x - 3, at.y + y, 6, y < 3 ? '#f8f8f8' : '#f8d8b0')
    }
    for (let i = 0; i < 3; i += 1) {
      const t = (progress * 1.5 + i / 3) % 1
      const note = { x: at.x - 30 + i * 30, y: at.y - 4 - t * 22 }
      paint.dot(note.x, note.y, 5, '#f8f8f8')
      for (let k = 1; k <= 4; k += 1) paint.dot(note.x + 4, note.y - k * 3, 2, '#f8f8f8')
    }
  },
}

/** Objeto en píxel: una bolsita con lazo (lo que cambia de manos con Truco). */
function itemIcon(paint: Painter, center: Point, color: string): void {
  for (let y = -6; y <= 7; y += 3) for (let x = -7; x <= 6; x += 3) paint.dot(center.x + x, center.y + y, 3, color)
  for (const dx of [-4, 0, 3]) paint.dot(center.x + dx, center.y - 10, 3, '#f8f8f8')
}

/** Truco: los objetos de los dos cambian de manos en arcos que se cruzan, con un destello al llegar. */
const trick: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const swap = phase(progress, 0.15, 0.75)
    if (progress < 0.8) {
      itemIcon(paint, along(c, swap, 34), '#f8d030')
      itemIcon(paint, along({ ...c, user: c.target, target: c.user }, swap, -34), '#78c8f8')
    }
    for (const [who, t] of [[c.user, phase(progress, 0.75, 1)], [c.target, phase(progress, 0.75, 1)]] as const) {
      if (t > 0 && t < 1) ring(paint, who, 6 + t * 12, '#f8f8f8', 2, 10)
    }
    if (progress < 0.15) for (const who of [c.user, c.target]) ring(paint, who, 14 - progress * 40, '#f8c8e8', 2, 10)
  },
}

// ---------- quinta tanda (30/10/2026): los 20 siguientes por uso ----------

/** Pintor que descarta lo que cae fuera de la pantalla (efectos que la cruzan entera: meteoros, ondas expansivas). */
const clipped = (paint: Painter, c: FxContext): Painter => ({
  dot: (x, y, size, color) => {
    if (x >= -4 && x <= c.width + 4 && y >= -8 && y <= c.height + 4) paint.dot(x, y, size, color)
  },
})

/** Roca en píxel (rombo terroso con brillo). */
function rock(paint: Painter, center: Point, radius: number): void {
  diamond(paint, center, radius, '#a08848', '#d8c090')
}

/** Pedrada: rocas lanzadas en arco que revientan en esquirlas sobre el objetivo (se repite en cada golpe). */
const rockblast: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    const flight = phase(progress, 0.05, 0.5)
    if (flight > 0 && flight < 1) rock(paint, along(c, flight, 30), 8)
    shards(paint, c.target, phase(progress, 0.5, 0.95), seeds, '#a08848', 40)
    burst(paint, c.target, phase(progress, 0.5, 0.8), '#a08848', '#d8c090', 6, 22)
  },
  shake: shakeTarget(0.5, 0.8),
}

/** Cabeza de Hierro: el usuario embiste envuelto en un brillo metálico y un destello en estrella al chocar. */
const ironhead: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const dash = phase(progress, 0.05, 0.5)
    if (dash > 0 && dash < 1) {
      const at = lerpPoint(c.user, c.target, dash)
      orb(paint, at, 9, '#a8a8c0', '#f8f8f8')
      paint.dot(at.x - 5, at.y - 6, 3, '#ffffff')
    }
    const hit = phase(progress, 0.5, 0.9)
    if (hit > 0 && hit < 1) star(paint, c.target, 10 + hit * 14, hit < 0.5 ? '#f8f8f8' : '#a8a8c0')
  },
  shake: shakeTarget(0.5, 0.85, 3),
}

/** Sorpresa: dos manos dan una palmada justo delante del objetivo y saltan estrellas. */
const fakeout: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const close = phase(progress, 0.05, 0.35)
    if (progress < 0.45) {
      for (const side of [-1, 1]) {
        const x = c.target.x + side * (4 + (1 - close) * 30)
        for (let y = -12; y <= 10; y += 3) paint.dot(x - 3, c.target.y + y, 7, y < -8 ? '#f8f8f8' : '#f8d8b0')
      }
    }
    burst(paint, c.target, phase(progress, 0.35, 0.75), '#f8f8f8', '#f8e070', 8, 30)
  },
  shake: shakeTarget(0.35, 0.7, 3),
}

/** Bomba Lodo: una masa de lodo morado vuela en arco y salpica gotas que escurren. */
const sludgebomb: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    const flight = phase(progress, 0.05, 0.5)
    if (flight > 0 && flight < 1) orb(paint, along(c, flight, 36), 8, '#9040a0', '#d888e0')
    const splash = phase(progress, 0.5, 1)
    if (splash > 0 && splash < 1) {
      for (let i = 0; i < 8; i += 1) {
        const x = c.target.x - 24 + seeds[i] * 48
        paint.dot(x, c.target.y - 14 + seeds[i + 8] * 20 + splash * 18, 4, i % 2 ? '#9040a0' : '#d888e0')
      }
    }
  },
  shake: shakeTarget(0.5, 0.85),
}

/** Drenadoras: tres semillas vuelan al objetivo y brotan lianas que se enroscan alrededor. */
const leechseed: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.08, 0.4 + i * 0.08)
      if (t > 0 && t < 1) orb(paint, along(c, t, 26 + i * 8), 5, '#a07838', '#d8b070')
    }
    const grow = phase(progress, 0.5, 0.9)
    if (grow > 0 && progress < 0.97) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 18 * grow; k += 1) {
          const angle = k * 0.5 * side
          paint.dot(c.target.x + Math.cos(angle) * (20 - k * 0.4), c.target.y + 16 - k * 2.6, 4, k % 3 ? '#58a838' : '#a8e070')
        }
      }
    }
  },
}

/** Sofoco: el usuario se pone al rojo y una llamarada enorme envuelve al objetivo, con anillos de calor. */
const overheat: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const glow = phase(progress, 0, 0.3)
    if (progress < 0.35) orb(paint, c.user, 6 + glow * 8, '#f8f8d0', '#ffffff')
    const travel = phase(progress, 0.25, 0.55)
    if (travel > 0 && travel < 1) beam(paint, c.user, lerpPoint(c.user, c.target, travel), 1, '#f87830', '#f8f8d0', 7, 3)
    const blast = phase(progress, 0.55, 1)
    if (blast > 0 && blast < 1) {
      orb(paint, c.target, 10 + blast * 12, blast < 0.5 ? '#f8f8d0' : '#f87830', '#f8d050')
      ring(paint, c.target, 20 + blast * 22, '#f85020', 3, 22)
    }
  },
  shake: (progress) => (inPhase(progress, 0.55, 0.9) ? { who: 'screen', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : null),
}

/** Cometa Draco: meteoros caen del cielo en diagonal sobre el objetivo y estallan. */
const dracometeor: Effect = {
  duration: 1000,
  draw(screenPaint, progress, c) {
    const paint = clipped(screenPaint, c)
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.12, 0.45 + i * 0.12)
      if (t <= 0 || t >= 1) continue
      const land = { x: c.target.x - 24 + i * 16, y: c.target.y + (i % 2) * 8 }
      const from = { x: land.x - 70, y: -14 }
      const at = lerpPoint(from, land, t)
      beam(paint, from, at, 1, '#7038f8', '#f8a050', 3)
      orb(paint, at, 6, '#f87830', '#f8f0a0')
    }
    for (let i = 0; i < 4; i += 1) burst(paint, { x: c.target.x - 24 + i * 16, y: c.target.y + (i % 2) * 8 }, phase(progress, 0.45 + i * 0.12, 0.7 + i * 0.1), '#7038f8', '#f8a050', 6, 18)
  },
  shake: (progress) => (inPhase(progress, 0.45, 0.95) ? { who: 'screen', dx: 0, dy: Math.round(Math.sin(progress * 80) * 2) } : null),
}

/** Lluevehojas: un remolino de hojas sale del usuario y envuelve al objetivo girando. */
const leafstorm: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    for (let i = 0; i < 16; i += 1) {
      const t = phase(progress, i * 0.02, 0.55 + i * 0.02)
      if (t <= 0) continue
      const swirl = phase(progress, 0.55, 1)
      if (swirl >= 1) continue
      const angle = i * 0.8 + progress * 14
      const radius = t < 1 ? 10 : 30 - swirl * 10
      const center = t < 1 ? along(c, t, 18) : c.target
      diamond(paint, { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius * 0.6 }, 3, i % 2 ? '#58a838' : '#88d050', '#c8f0a0')
    }
  },
  shake: shakeTarget(0.55, 0.95),
}

/** Pulso Dragón: una onda azul y morada, ancha y ondulante, cruza hasta el objetivo con una cabeza brillante. */
const dragonpulse: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.6)
    if (t > 0 && progress < 0.75) {
      beam(paint, c.user, lerpPoint(c.user, c.target, t), 1, '#5838c8', '#88b8f8', 6, 5)
      orb(paint, lerpPoint(c.user, c.target, t), 9, '#5838c8', '#c8d8f8')
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), '#5838c8', '#88b8f8', 10, 32)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Doble Filo: el usuario embiste a toda velocidad; el choque sacude a los dos (el retroceso le hace daño). */
const doubleedge: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const dash = phase(progress, 0.05, 0.45)
    if (dash > 0 && dash < 1) {
      for (let k = 0; k < 4; k += 1) orb(paint, lerpPoint(c.user, c.target, Math.max(0, dash - k * 0.07)), 9 - k * 2, k ? '#c8c8c8' : '#f8f8f8', '#ffffff')
    }
    burst(paint, c.target, phase(progress, 0.45, 0.8), '#f8f8f8', '#f8e070', 10, 34)
    burst(paint, c.user, phase(progress, 0.6, 0.9), '#e83030', '#f8a0a0', 6, 18)
  },
  shake: (progress) => (inPhase(progress, 0.45, 0.7) ? { who: 'target', dx: Math.round(Math.sin(progress * 90) * 3), dy: 0 } : inPhase(progress, 0.7, 0.9) ? { who: 'user', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : null),
}

/** Explosión: el usuario estalla en una bola blanca y naranja y una onda recorre la pantalla, que tiembla. */
const explosion: Effect = {
  duration: 1000,
  draw(screenPaint, progress, c) {
    const paint = clipped(screenPaint, c)
    const blast = phase(progress, 0.1, 0.6)
    if (blast > 0 && progress < 0.8) {
      orb(paint, c.user, 8 + blast * 30, blast < 0.4 ? '#ffffff' : '#f87830', '#f8f0a0')
      orb(paint, c.user, 4 + blast * 14, '#ffffff', '#ffffff')
    }
    const wave = phase(progress, 0.3, 1)
    if (wave > 0 && wave < 1) ring(paint, c.user, 30 + wave * 150, wave < 0.5 ? '#f8d050' : '#f87830', 4, 40)
  },
  shake: (progress) => (inPhase(progress, 0.15, 0.85) ? { who: 'screen', dx: Math.round(Math.sin(progress * 110) * 3), dy: Math.round(Math.cos(progress * 90) * 2) } : null),
}

/** Relevo: un testigo sale girando del usuario hacia arriba dejando un rastro de destellos. */
const batonpass: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const rise = phase(progress, 0.1, 0.85)
    if (rise <= 0 || rise >= 1) return
    const at = { x: c.user.x, y: c.user.y - 10 - rise * 90 }
    const angle = progress * 24
    for (let k = -4; k <= 4; k += 1) paint.dot(at.x + Math.cos(angle) * k * 3, at.y + Math.sin(angle) * k * 3, 4, Math.abs(k) === 4 ? '#e83030' : '#f8f8f8')
    for (let k = 1; k <= 4; k += 1) {
      const trail = { x: c.user.x + Math.sin((rise - k * 0.05) * 20) * 6, y: c.user.y - 10 - Math.max(0, rise - k * 0.06) * 90 }
      paint.dot(trail.x, trail.y, 3, '#f8e070')
    }
  },
}

/** Canto Helado: esquirlas de hielo salen disparadas en fila, muy rápido, y se rompen en el objetivo. */
const iceshard: Effect = {
  duration: 550,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.07, 0.35 + i * 0.07)
      if (t > 0 && t < 1) diamond(paint, lerpPoint(c.user, c.target, t), 6, '#88c8f0', '#e8f8f8')
    }
    shards(paint, c.target, phase(progress, 0.45, 0.95), seeds, '#c8e8f8', 26)
  },
  shake: shakeTarget(0.45, 0.75),
}

/** Foco Resplandor: un anillo de luz plateada se carga delante del usuario y dispara un haz blanco. */
const flashcannon: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const charge = phase(progress, 0, 0.3)
    if (progress < 0.35) ring(paint, c.user, 20 - charge * 12, '#c8c8d8', 3, 16, progress * 10)
    const shot = phase(progress, 0.3, 0.6)
    if (shot > 0 && progress < 0.75) beam(paint, c.user, lerpPoint(c.user, c.target, shot), 1, '#c8c8d8', '#ffffff', 6)
    const hit = phase(progress, 0.6, 0.95)
    if (hit > 0 && hit < 1) orb(paint, c.target, 8 + hit * 10, '#ffffff', '#ffffff')
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Hoja Aguda: una hoja verde, como una espada, corta al objetivo en diagonal. */
const leafblade: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const cut = phase(progress, 0.1, 0.5)
    if (cut > 0 && progress < 0.6) {
      const from = { x: c.target.x - 30, y: c.target.y - 30 }
      beam(paint, from, { x: c.target.x + 30, y: c.target.y + 26 }, cut, '#58a838', '#c8f0a0', 4)
      diamond(paint, lerpPoint(from, { x: c.target.x + 30, y: c.target.y + 26 }, cut), 5, '#58a838', '#c8f0a0')
    }
    burst(paint, c.target, phase(progress, 0.5, 0.85), '#58a838', '#c8f0a0', 6, 22)
  },
  shake: shakeTarget(0.5, 0.8),
}

/** Sonámbulo: el usuario, dormido, suelta zetas y una nota sale de su boca. */
const sleeptalk: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    for (let i = 0; i < 2; i += 1) {
      const t = (progress * 1.2 + i * 0.5) % 1
      sleepZ(paint, { x: c.user.x + 10 + i * 10 + Math.sin(t * 6) * 4, y: c.user.y - 30 - t * 30 }, 2, '#f8f8f8')
    }
    const note = { x: c.user.x - 16, y: c.user.y - 34 - phase(progress, 0.2, 0.9) * 18 }
    paint.dot(note.x, note.y, 4, '#f8f8f8')
    for (let k = 1; k <= 3; k += 1) paint.dot(note.x + 3, note.y - k * 3, 2, '#f8f8f8')
  },
}

/** Puya Nociva: un pincho morado se clava en el objetivo y suben burbujas de veneno. */
const poisonjab: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const thrust = phase(progress, 0.05, 0.4)
    if (thrust > 0 && progress < 0.5) {
      const dir = c.target.x > c.user.x ? 1 : -1
      const tip = { x: c.target.x - dir * 34 * (1 - thrust), y: c.target.y }
      beam(paint, { x: tip.x - dir * 26, y: tip.y + 8 }, tip, 1, '#9040a0', '#d888e0', 6)
    }
    for (let i = 0; i < 5; i += 1) {
      const t = phase(progress, 0.4 + i * 0.06, 0.85 + i * 0.03)
      if (t > 0 && t < 1) ring(paint, { x: c.target.x - 20 + i * 10, y: c.target.y - t * 32 }, 4, '#d888e0', 2, 10)
    }
  },
  shake: shakeTarget(0.4, 0.7),
}

/** Líneas de velocidad entre el usuario y el objetivo (`count` rayas paralelas). */
function speedLines(paint: Painter, c: FxContext, t: number, count: number, color: string): void {
  // Sin recorrido aún, la cabeza y la cola coinciden y el haz no tiene dirección.
  if (t <= 0) return
  const length = Math.hypot(c.target.x - c.user.x, c.target.y - c.user.y)
  const nx = -(c.target.y - c.user.y) / length
  const ny = (c.target.x - c.user.x) / length
  for (let k = 0; k < count; k += 1) {
    const offset = (k - (count - 1) / 2) * 8
    const shift = { x: nx * offset, y: ny * offset }
    const head = lerpPoint(c.user, c.target, t)
    const tail = lerpPoint(c.user, c.target, Math.max(0, t - 0.35))
    beam(paint, { x: tail.x + shift.x, y: tail.y + shift.y }, { x: head.x + shift.x, y: head.y + shift.y }, 1, color, '#ffffff', 2)
  }
}

/** Ataque Rápido: rayas de velocidad blancas hasta el objetivo y un golpe seco. */
const quickattack: Effect = {
  duration: 550,
  draw(paint, progress, c) {
    const dash = phase(progress, 0.05, 0.4)
    if (dash > 0 && progress < 0.5) speedLines(paint, c, dash, 3, '#f8f8f8')
    burst(paint, c.target, phase(progress, 0.4, 0.75), '#f8f8f8', '#f8e070', 8, 24)
  },
  shake: shakeTarget(0.4, 0.7),
}

/** Velocidad Extrema: el usuario zigzaguea por el campo dejando estelas doradas y golpea con un destello. */
const extremespeed: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const zig = phase(progress, 0.05, 0.5)
    const corners = [c.user, { x: c.target.x, y: c.user.y - 10 }, { x: c.user.x + 30, y: c.target.y }, c.target]
    for (let k = 0; k < 3; k += 1) {
      const t = phase(zig, k / 3, (k + 1) / 3)
      if (t > 0 && progress < 0.6) beam(paint, corners[k], lerpPoint(corners[k], corners[k + 1], t), 1, '#f8d050', '#ffffff', 3)
    }
    const hit = phase(progress, 0.5, 0.85)
    if (hit > 0 && hit < 1) {
      orb(paint, c.target, 6 + hit * 10, '#ffffff', '#ffffff')
      burst(paint, c.target, hit, '#f8d050', '#ffffff', 10, 30)
    }
  },
  shake: shakeTarget(0.5, 0.8, 3),
}

/** Terratemblor: ondas de tierra salen del usuario por el suelo hasta el objetivo, que tiembla. */
const bulldoze: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let k = 0; k < 4; k += 1) {
      const t = phase(progress, k * 0.1, k * 0.1 + 0.55)
      if (t <= 0 || t >= 1) continue
      const at = lerpPoint({ x: c.user.x, y: c.user.y + 14 }, { x: c.target.x, y: c.target.y + 14 }, t)
      for (let s = -3; s <= 3; s += 1) paint.dot(at.x + s * 6, at.y - Math.abs(Math.sin(s + progress * 10)) * 6, 3, k % 2 ? '#a07838' : '#d8b070')
    }
  },
  shake: (progress) => (inPhase(progress, 0.3, 0.9) ? { who: 'target', dx: Math.round(Math.sin(progress * 100) * 2), dy: Math.round(Math.cos(progress * 70)) } : null),
}

// ---------- sexta tanda (30/10/2026): los 20 siguientes por uso ----------

/** Vendaval: un tornado gris y blanco se alza sobre el objetivo, girando, con briznas que salen despedidas. */
const hurricane: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    const rise = phase(progress, 0, 0.35)
    const fade = phase(progress, 0.85, 1)
    if (fade >= 1) return
    for (let level = 0; level < 9 * rise; level += 1) {
      const y = c.target.y + 18 - level * 9
      const radius = 8 + level * 3
      for (let k = 0; k < 10; k += 1) {
        const angle = (k / 10) * Math.PI * 2 + progress * 20 + level * 0.6
        paint.dot(c.target.x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.25, 2, k % 3 ? '#d0d8e0' : '#ffffff')
      }
    }
    const seeds = seedsFor(c, 16)
    shards(paint, { x: c.target.x, y: c.target.y - 30 }, phase(progress, 0.4, 0.95), seeds, '#a8b0b8', 50)
  },
  shake: (progress) => (inPhase(progress, 0.3, 0.9) ? { who: 'target', dx: Math.round(Math.sin(progress * 70) * 2), dy: 0 } : null),
}

/** Giro Rápido: el usuario gira con arcos blancos a su alrededor y lanza esquirlas fuera (barre las trampas). */
const rapidspin: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const spin = phase(progress, 0, 0.6)
    if (spin > 0 && spin < 1) {
      for (let k = 0; k < 3; k += 1) crescent(paint, c.user, progress * 30 + (k * Math.PI * 2) / 3, 24, '#c8c8c8', '#ffffff')
    }
    const seeds = seedsFor(c, 16)
    shards(paint, c.user, phase(progress, 0.45, 0.95), seeds, '#a08848', 60)
    burst(paint, c.target, phase(progress, 0.5, 0.8), '#f8f8f8', '#f8e070', 6, 20)
  },
  shake: shakeTarget(0.5, 0.75),
}

/** Chispazo: el usuario suelta rayos en zigzag en todas direcciones; uno alcanza al objetivo. */
const discharge: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    sparks(paint, c.user, phase(progress, 0.05, 0.55), 10)
    const bolt = phase(progress, 0.3, 0.7)
    if (bolt > 0 && progress < 0.8) {
      const steps = Math.floor(bolt * 12)
      for (let k = 0; k <= steps; k += 1) {
        const at = lerpPoint(c.user, c.target, k / 12)
        paint.dot(at.x + (k % 2 ? 5 : -5), at.y, 3, k % 2 ? '#f8f080' : '#f8c818')
      }
    }
    sparks(paint, c.target, phase(progress, 0.65, 1), 6)
  },
  shake: shakeTarget(0.65, 0.95),
}

/** Síntesis: motas de luz verde y dorada caen sobre el usuario, que brilla. */
const synthesis: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 24)
    for (let i = 0; i < 12; i += 1) {
      const t = (progress * 1.4 + seeds[i]) % 1
      if (progress > 0.85) break
      paint.dot(c.user.x - 26 + seeds[i + 12] * 52, c.user.y - 60 + t * 56, 3, i % 2 ? '#a8e070' : '#f8e070')
    }
    const glow = phase(progress, 0.5, 1)
    if (glow > 0 && glow < 1) ring(paint, c.user, 14 + glow * 10, '#a8e070', 3, 16, progress * 6)
  },
}

/** Rayo Solar: un haz ancho, blanco y amarillo, sale del usuario hasta el objetivo con chispas en los bordes. */
const solarbeam: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const charge = phase(progress, 0, 0.25)
    if (progress < 0.3) orb(paint, c.user, 4 + charge * 8, '#f8f0a0', '#ffffff')
    const shot = phase(progress, 0.2, 0.5)
    if (shot > 0 && progress < 0.85) {
      beam(paint, c.user, lerpPoint(c.user, c.target, shot), 1, '#f8e070', '#ffffff', 7)
      beam(paint, c.user, lerpPoint(c.user, c.target, shot), 1, '#f8f8d0', '#ffffff', 3, 6)
    }
    const hit = phase(progress, 0.5, 0.95)
    if (hit > 0 && hit < 1) orb(paint, c.target, 10 + hit * 10, '#f8f0a0', '#ffffff')
  },
  shake: shakeTarget(0.5, 0.9, 3),
}

/** Latigazo: una liana verde azota al objetivo dos veces en arco. */
const powerwhip: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let k = 0; k < 2; k += 1) {
      const t = phase(progress, 0.05 + k * 0.3, 0.35 + k * 0.3)
      if (t <= 0 || t >= 1) continue
      for (let s = 0; s < 14; s += 1) {
        const along2 = s / 14
        const angle = -2.4 + t * 2.2 + along2 * 0.6 * (k ? -1 : 1)
        paint.dot(c.target.x + Math.cos(angle) * along2 * 44, c.target.y + Math.sin(angle) * along2 * 44, 4, s % 3 ? '#58a838' : '#a8e070')
      }
    }
    burst(paint, c.target, phase(progress, 0.6, 0.9), '#58a838', '#c8f0a0', 6, 22)
  },
  shake: (progress) => (inPhase(progress, 0.3, 0.4) || inPhase(progress, 0.6, 0.75) ? { who: 'target', dx: Math.round(Math.sin(progress * 90) * 3), dy: 0 } : null),
}

/** Envite Ígneo: el usuario, envuelto en llamas, embiste y estalla en fuego; el retroceso lo sacude. */
const flareblitz: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    const dash = phase(progress, 0.1, 0.5)
    if (progress < 0.5) {
      const at = lerpPoint(c.user, c.target, dash)
      orb(paint, at, 12, '#f87830', '#f8d050')
      flames(paint, at, (progress * 3) % 1, seeds)
    }
    const blast = phase(progress, 0.5, 0.9)
    if (blast > 0 && blast < 1) {
      orb(paint, c.target, 8 + blast * 16, blast < 0.5 ? '#f8f0a0' : '#f87830', '#f8d050')
      flames(paint, c.target, blast, seeds)
    }
  },
  shake: (progress) => (inPhase(progress, 0.5, 0.8) ? { who: 'target', dx: Math.round(Math.sin(progress * 90) * 3), dy: 0 } : inPhase(progress, 0.8, 0.95) ? { who: 'user', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : null),
}

/** Deseo: una estrella sube del usuario hacia el cielo y titila. */
const wish: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const rise = phase(progress, 0.05, 0.6)
    if (progress > 0.95) return
    const at = { x: c.user.x + rise * 20, y: c.user.y - 20 - rise * 80 }
    star(paint, at, 6 + Math.round(Math.sin(progress * 30) * 2), '#f8e070')
    for (let k = 1; k <= 4; k += 1) {
      const trail = { x: c.user.x + Math.max(0, rise - k * 0.07) * 20, y: c.user.y - 20 - Math.max(0, rise - k * 0.07) * 80 }
      paint.dot(trail.x, trail.y, 2, '#f8f8d0')
    }
  },
}

/** Bomba Germen: semillas en arco que estallan en verde sobre el objetivo (varias). */
const seedbomb: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.1, 0.4 + i * 0.1)
      if (t > 0 && t < 1) orb(paint, along(c, t, 30 + i * 10), 4, '#a07838', '#d8b070')
      burst(paint, { x: c.target.x - 14 + i * 14, y: c.target.y - 4 + (i % 2) * 8 }, phase(progress, 0.4 + i * 0.1, 0.65 + i * 0.1), '#58a838', '#c8f0a0', 6, 18)
    }
  },
  shake: shakeTarget(0.4, 0.85),
}

/** Puño Bala: puños metálicos pequeños golpean muy rápido, uno tras otro. */
const bulletpunch: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, k * 0.18, k * 0.18 + 0.2)
      if (t <= 0 || t >= 1) continue
      const at = { x: c.target.x - 12 + k * 12, y: c.target.y - 8 + (k % 2) * 12 }
      if (t < 0.7) fist(paint, at, 2 + t * 2, '#a8a8c0', '#f8f8f8')
      else star(paint, at, 10, '#f8f8f8')
    }
  },
  shake: shakeTarget(0.1, 0.65, 2),
}

/** Garra Dragón: tres zarpazos verdes y morados cruzan al objetivo en diagonal. */
const dragonclaw: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, 0.05 + k * 0.08, 0.4 + k * 0.08)
      if (t <= 0 || t >= 1) continue
      const from = { x: c.target.x - 26 + k * 12, y: c.target.y - 30 }
      beam(paint, from, { x: from.x + 20, y: from.y + 56 }, t, k === 1 ? '#7038f8' : '#58c878', '#e0f8e8', 3)
    }
    burst(paint, c.target, phase(progress, 0.55, 0.85), '#7038f8', '#b8a0f8', 6, 20)
  },
  shake: shakeTarget(0.35, 0.75),
}

/** Testarazo: el usuario carga como una roca y el choque revienta en piedras; el retroceso lo sacude. */
const headsmash: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 20)
    const dash = phase(progress, 0.1, 0.5)
    if (progress < 0.5) rock(paint, lerpPoint(c.user, c.target, dash), 10)
    const hit = phase(progress, 0.5, 0.95)
    if (hit > 0 && hit < 1) {
      star(paint, c.target, 12 + hit * 14, '#f8f8f8')
      shards(paint, c.target, hit, seeds, '#a08848', 46)
    }
  },
  shake: (progress) => (inPhase(progress, 0.5, 0.8) ? { who: 'screen', dx: Math.round(Math.sin(progress * 100) * 3), dy: 0 } : inPhase(progress, 0.8, 0.95) ? { who: 'user', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : null),
}

/** Campana: una campana dorada suena sobre el usuario y salen notas. */
function bell(paint: Painter, center: Point, swing: number): void {
  const rows = ['..##..', '.####.', '.####.', '######', '######', '..##..']
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) if (row[x] === '#') paint.dot(center.x + (x - 3) * 3 + swing * (5 - y), center.y + (y - 3) * 3, 3, y === 5 ? '#a07838' : y < 2 ? '#f8f0a0' : '#f8c838')
  })
}

/** Cascabel Cura: suena una campana sobre el usuario y salen notas y destellos. */
const healbell: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    bell(paint, { x: c.user.x, y: c.user.y - 46 }, Math.round(Math.sin(progress * 24)))
    for (let i = 0; i < 4; i += 1) {
      const t = (progress * 1.4 + i / 4) % 1
      const note = { x: c.user.x - 30 + i * 20 + Math.sin(t * 6) * 4, y: c.user.y - 40 - t * 24 }
      paint.dot(note.x, note.y, 4, '#f8f8f8')
      for (let k = 1; k <= 3; k += 1) paint.dot(note.x + 3, note.y - k * 3, 2, '#f8f8f8')
    }
  },
}

/** Pulimento: el usuario brilla: destellos en rombo giran a su alrededor y un reflejo lo recorre. */
const rockpolish: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let k = 0; k < 5; k += 1) {
      const angle = progress * 12 + (k / 5) * Math.PI * 2
      diamond(paint, { x: c.user.x + Math.cos(angle) * 26, y: c.user.y - 10 + Math.sin(angle) * 12 }, 3, '#d8c090', '#ffffff')
    }
    const shine = phase(progress, 0.3, 0.8)
    if (shine > 0 && shine < 1) beam(paint, { x: c.user.x - 22 + shine * 44, y: c.user.y - 34 }, { x: c.user.x - 34 + shine * 44, y: c.user.y + 10 }, 1, '#f8f8f8', '#ffffff', 3)
  },
}

/** Puño Certero: el usuario se concentra (anillos que se cierran) y un puño enorme golpea al objetivo. */
const focuspunch: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, k * 0.1, k * 0.1 + 0.3)
      if (t > 0 && t < 1) ring(paint, c.user, 34 - t * 26, '#f8a050', 3, 18)
    }
    const punchT = phase(progress, 0.45, 0.7)
    if (punchT > 0 && progress < 0.75) fist(paint, lerpPoint(c.user, c.target, punchT), 3 + punchT * 2, '#e83030', '#f8a0a0')
    burst(paint, c.target, phase(progress, 0.7, 0.95), '#e83030', '#f8f8f8', 10, 36)
  },
  shake: shakeTarget(0.7, 0.95, 3),
}

/** Golpe Aéreo: dos tajos blancos en aspa, rapidísimos, que no fallan. */
const aerialace: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const first = phase(progress, 0.05, 0.35)
    const second = phase(progress, 0.25, 0.55)
    if (first > 0 && first < 1) beam(paint, { x: c.target.x - 28, y: c.target.y - 28 }, { x: c.target.x + 28, y: c.target.y + 28 }, first, '#f8f8f8', '#ffffff', 3)
    if (second > 0 && second < 1) beam(paint, { x: c.target.x + 28, y: c.target.y - 28 }, { x: c.target.x - 28, y: c.target.y + 28 }, second, '#f8f8f8', '#ffffff', 3)
    burst(paint, c.target, phase(progress, 0.55, 0.85), '#f8f8f8', '#a8d8f8', 8, 22)
  },
  shake: shakeTarget(0.35, 0.7),
}

/** Doble Equipo: siluetas del usuario aparecen y desaparecen a los lados, parpadeando. */
const doubleteam: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    if (progress > 0.92) return
    const spread = phase(progress, 0, 0.4)
    for (const side of [-1, 1]) {
      if (Math.floor(progress * 14 + (side > 0 ? 1 : 0)) % 2) continue
      const center = { x: c.user.x + side * spread * 40, y: c.user.y - 16 }
      for (let k = 0; k < 16; k += 1) {
        const angle = (k / 16) * Math.PI * 2
        paint.dot(center.x + Math.cos(angle) * 16, center.y + Math.sin(angle) * 24, 3, '#e0e8f0')
      }
    }
  },
}

/** Energibola: una bola verde de luz, con remolinos, crece en el usuario y vuela hasta el objetivo. */
const energyball: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const travel = phase(progress, 0.15, 0.6)
    if (progress < 0.6) {
      const at = lerpPoint(c.user, c.target, travel)
      const size = 4 + phase(progress, 0, 0.15) * 6
      orb(paint, at, size, '#58c058', '#d8f8c0')
      for (let k = 0; k < 3; k += 1) {
        const angle = progress * 20 + (k / 3) * Math.PI * 2
        paint.dot(at.x + Math.cos(angle) * (size + 4), at.y + Math.sin(angle) * (size + 4), 2, '#f8f8d0')
      }
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), '#58c058', '#d8f8c0', 10, 30)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Viento Hielo: una ráfaga helada cruza hacia el objetivo con copos y rayas azules. */
const icywind: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 40)
    for (let i = 0; i < 16; i += 1) {
      const t = phase(progress, seeds[i] * 0.3, seeds[i] * 0.3 + 0.6)
      if (t <= 0 || t >= 1) continue
      const at = lerpPoint(c.user, c.target, t)
      const point = { x: at.x + (seeds[i + 16] - 0.5) * 40, y: at.y + (seeds[(i + 7) % 40] - 0.5) * 40 + Math.sin(t * 10 + i) * 4 }
      if (i % 2) snowflake(paint, point, '#a8d8f8')
      else for (let k = 0; k < 3; k += 1) paint.dot(point.x - k * 4 * Math.sign(c.target.x - c.user.x), point.y, 2, '#c8e8f8')
    }
  },
  shake: shakeTarget(0.55, 0.9),
}

/** Mazazo: un tronco enorme cae sobre el objetivo y salen hojas y astillas; el retroceso sacude al usuario. */
const woodhammer: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    const fall = phase(progress, 0.1, 0.45)
    if (progress < 0.5) {
      const top = c.target.y - 70 + fall * 50
      for (let y = 0; y < 18; y += 3) for (let x = -18; x <= 18; x += 3) paint.dot(c.target.x + x, top + y, 3, y === 0 || x === -18 ? '#d8b070' : y % 6 ? '#a07838' : '#785028')
    }
    shards(paint, c.target, phase(progress, 0.45, 0.95), seeds, '#58a838', 40)
    burst(paint, c.target, phase(progress, 0.45, 0.75), '#a07838', '#d8b070', 8, 26)
  },
  shake: (progress) => (inPhase(progress, 0.45, 0.75) ? { who: 'target', dx: 0, dy: Math.round(Math.sin(progress * 90) * 3) } : inPhase(progress, 0.75, 0.9) ? { who: 'user', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : null),
}

// ---------- séptima tanda (30/10/2026): los 20 siguientes por uso ----------

/** Colmillo Hielo: unas fauces blancas muerden y saltan cristales de hielo. */
const icefang: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    if (progress < 0.55) jaws(paint, c.target, phase(progress, 0.1, 0.45), 3, '#f8f8f8')
    for (let i = 0; i < 6; i += 1) {
      const t = phase(progress, 0.45, 0.95)
      if (t <= 0 || t >= 1) continue
      const angle = seeds[i] * Math.PI * 2
      diamond(paint, { x: c.target.x + Math.cos(angle) * t * 30, y: c.target.y + Math.sin(angle) * t * 24 }, 3, '#88c8f0', '#e8f8f8')
    }
  },
  shake: shakeTarget(0.4, 0.75),
}

/** Colmillo Ígneo: unas fauces muerden y prenden llamas en el objetivo. */
const firefang: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    if (progress < 0.55) jaws(paint, c.target, phase(progress, 0.1, 0.45), 3, '#f8f8f8')
    flames(paint, c.target, phase(progress, 0.45, 1), seeds)
  },
  shake: shakeTarget(0.4, 0.75),
}

/** Joya de Luz: gemas de colores salen disparadas del usuario y destellan al llegar. */
const powergem: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const colors = [['#e83030', '#f8a0a0'], ['#3878e8', '#a8c8f8'], ['#38b848', '#a8f0a8'], ['#f8c818', '#f8f0a0']]
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.06, 0.45 + i * 0.06)
      if (t > 0 && t < 1) diamond(paint, along(c, t, 10 + i * 8), 5, colors[i][0], colors[i][1])
    }
    const hit = phase(progress, 0.6, 0.95)
    if (hit > 0 && hit < 1) star(paint, c.target, 8 + hit * 14, '#f8f8f8')
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Danza Aleteo: escamas irisadas suben en ocho alrededor del usuario, como alas de mariposa. */
const quiverdance: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    const colors = ['#f878c8', '#78c8f8', '#f8e070', '#a8f0a8']
    for (let i = 0; i < 16; i += 1) {
      const t = (progress + i / 16) % 1
      const angle = t * Math.PI * 2
      const x = c.user.x + Math.sin(angle) * 30
      const y = c.user.y - 20 + Math.sin(angle * 2) * 14 - progress * 16
      paint.dot(x, y, 3, colors[i % 4])
    }
  },
}

/** Cola Dragón: una cola morada barre al objetivo y lo saca de lado. */
const dragontail: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const swing = phase(progress, 0.05, 0.5)
    if (swing > 0 && swing < 1) for (let k = 0; k < 4; k += 1) crescent(paint, c.target, -2.6 + (swing - k * 0.08) * 3.4, 30 - k * 3, '#7038f8', '#b8a0f8')
    burst(paint, c.target, phase(progress, 0.5, 0.8), '#7038f8', '#b8a0f8', 8, 26)
  },
  shake: (progress) => (inPhase(progress, 0.5, 0.95) ? { who: 'target', dx: Math.round(phase(progress, 0.5, 0.95) * 6), dy: 0 } : null),
}

/** Imagen: el usuario se enfurece (aura roja que late) y embiste. */
const facade: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const angry = phase(progress, 0, 0.35)
    if (angry > 0 && angry < 1) ring(paint, c.user, 18 + Math.sin(progress * 40) * 3, '#e83030', 3, 16)
    const dash = phase(progress, 0.35, 0.6)
    if (dash > 0 && dash < 1) orb(paint, lerpPoint(c.user, c.target, dash), 8, '#e83030', '#f8a0a0')
    burst(paint, c.target, phase(progress, 0.6, 0.9), '#f8f8f8', '#f8a0a0', 8, 28)
  },
  shake: shakeTarget(0.6, 0.85, 3),
}

/** Ultrapuño: un puño entra a toda velocidad, con rayas de velocidad, antes que nadie. */
const machpunch: Effect = {
  duration: 600,
  draw(paint, progress, c) {
    const dash = phase(progress, 0.05, 0.4)
    if (dash > 0 && progress < 0.45) {
      speedLines(paint, c, dash, 3, '#f8f8f8')
      fist(paint, lerpPoint(c.user, c.target, dash), 2 + dash * 2, '#e88038', '#f8c890')
    }
    burst(paint, c.target, phase(progress, 0.4, 0.75), '#e88038', '#f8f8f8', 8, 26)
  },
  shake: shakeTarget(0.4, 0.7, 3),
}

/** Rizo Algodón: bolas de algodón se juntan alrededor del usuario y lo envuelven. */
const cottonguard: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const gather = phase(progress, 0, 0.6)
    if (progress > 0.95) return
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2 + progress * 2
      const radius = 60 - gather * 34
      orb(paint, { x: c.user.x + Math.cos(angle) * radius, y: c.user.y - 10 + Math.sin(angle) * radius * 0.7 }, 5, '#e8e8f0', '#ffffff')
    }
  },
}

/** Come Sueños: una nube de sueño rosa sale del objetivo y sus orbes vuelven en arco al usuario. */
const dreameater: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const cloud = phase(progress, 0, 0.3)
    if (progress < 0.5) for (let k = 0; k < 3; k += 1) orb(paint, { x: c.target.x - 10 + k * 10, y: c.target.y - 30 - cloud * 6 }, 5 + Math.round(cloud * 3), '#f8a8d8', '#f8e8f0')
    for (let i = 0; i < 5; i += 1) {
      const t = phase(progress, 0.3 + i * 0.06, 0.75 + i * 0.04)
      if (t > 0 && t < 1) orb(paint, along({ ...c, user: c.target, target: c.user }, t, 20 + i * 5), 3, '#f878c8', '#f8e8f0')
    }
    const glow = phase(progress, 0.75, 1)
    if (glow > 0 && glow < 1) ring(paint, c.user, 10 + glow * 12, '#f878c8', 2, 14)
  },
  shake: shakeTarget(0.1, 0.4),
}

/** Agilidad: el usuario deja estelas blancas a los lados, como si se moviera muy deprisa. */
const agility: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    if (progress > 0.9) return
    for (let k = 0; k < 5; k += 1) {
      const t = (progress * 2 + k / 5) % 1
      const y = c.user.y - 34 + k * 9
      const x = c.user.x - 40 + t * 80
      for (let s = 0; s < 5; s += 1) paint.dot(x - s * 5, y, 3, s < 2 ? '#ffffff' : '#c8d8f0')
    }
  },
}

/** Superdiente: dos colmillos enormes muerden el objetivo y un destello rojo marca el golpe. */
const superfang: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    if (progress < 0.55) jaws(paint, c.target, phase(progress, 0.1, 0.45), 1, '#f8f8f8')
    const hit = phase(progress, 0.45, 0.8)
    if (hit > 0 && hit < 1) orb(paint, c.target, 6 + hit * 12, '#e83030', '#f8a0a0')
  },
  shake: shakeTarget(0.45, 0.8, 3),
}

/** Espora: nubes de esporas caen meciéndose sobre el objetivo. */
const spore: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 30)
    for (let i = 0; i < 15; i += 1) {
      const t = (phase(progress, 0, 0.9) + seeds[i] * 0.4) % 1
      if (progress > 0.9) break
      const x = c.target.x - 30 + seeds[i + 15] * 60 + Math.sin(t * 8 + i) * 5
      paint.dot(x, c.target.y - 60 + t * 70, 4, i % 2 ? '#c8b070' : '#a8c060')
    }
  },
}

/** Remolino: un torbellino viaja hasta el objetivo y lo arrastra fuera de la pantalla. */
const whirlwind: Effect = {
  duration: 900,
  draw(screenPaint, progress, c) {
    const paint = clipped(screenPaint, c)
    const travel = phase(progress, 0, 0.5)
    const push = phase(progress, 0.5, 1)
    if (push >= 1) return
    const dir = c.target.x > c.user.x ? 1 : -1
    const center = push > 0 ? { x: c.target.x + dir * push * 80, y: c.target.y } : lerpPoint(c.user, c.target, travel)
    for (let level = 0; level < 5; level += 1) {
      for (let k = 0; k < 8; k += 1) {
        const angle = (k / 8) * Math.PI * 2 + progress * 24
        paint.dot(center.x + Math.cos(angle) * (6 + level * 3), center.y + 10 - level * 7 + Math.sin(angle) * 3, 2, '#d0d8e0')
      }
    }
  },
  shake: (progress) => (inPhase(progress, 0.5, 0.95) ? { who: 'target', dx: Math.round(phase(progress, 0.5, 0.95) * 6), dy: 0 } : null),
}

/** Rayo Confuso: una luz fantasmal que cambia de color va ondulando hasta el objetivo y parpadea sobre él. */
const confuseray: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const colors = ['#f87878', '#f8e070', '#78f878', '#78c8f8', '#c878f8']
    const t = phase(progress, 0.05, 0.6)
    if (progress < 0.95) {
      const at = along(c, t, 0)
      const point = { x: at.x, y: at.y + Math.sin(progress * 30) * 10 }
      orb(paint, point, 6, colors[Math.floor(progress * 20) % 5], '#ffffff')
    }
  },
}

/** Rayo Carga: chispas se juntan en el usuario y sale un haz eléctrico ondulado. */
const chargebeam: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    sparks(paint, c.user, phase(progress, 0, 0.3), 6)
    const shot = phase(progress, 0.25, 0.6)
    if (shot > 0 && progress < 0.75) beam(paint, c.user, lerpPoint(c.user, c.target, shot), 1, '#f8c818', '#f8f080', 4, 4)
    sparks(paint, c.target, phase(progress, 0.6, 0.95), 6)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Taladradora: un taladro de tierra gira y se clava en el objetivo. */
const drillrun: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.5)
    if (progress < 0.6) {
      const at = lerpPoint(c.user, c.target, t)
      const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
      for (let k = 0; k < 6; k += 1) {
        const radius = 14 - k * 2.2
        const offset = { x: at.x - Math.cos(heading) * k * 4, y: at.y - Math.sin(heading) * k * 4 }
        const spin = progress * 40 + k
        paint.dot(offset.x + Math.cos(spin) * radius * -Math.sin(heading), offset.y + Math.cos(spin) * radius * Math.cos(heading), 3, k % 2 ? '#a07838' : '#d8b070')
        paint.dot(offset.x - Math.cos(spin) * radius * -Math.sin(heading), offset.y - Math.cos(spin) * radius * Math.cos(heading), 3, '#785028')
      }
    }
    burst(paint, c.target, phase(progress, 0.5, 0.85), '#a07838', '#d8b070', 8, 26)
  },
  shake: shakeTarget(0.45, 0.85, 3),
}

/** Garra Umbría: garras de sombra salen del suelo bajo el objetivo y lo arañan hacia arriba. */
const shadowclaw: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, 0.1 + k * 0.07, 0.45 + k * 0.07)
      if (t <= 0 || t >= 1) continue
      const from = { x: c.target.x - 16 + k * 14, y: c.target.y + 24 }
      beam(paint, from, { x: from.x + 6, y: from.y - 56 }, t, '#504078', '#a890d0', 4)
    }
  },
  shake: shakeTarget(0.3, 0.7),
}

/** Masa Cósmica: estrellas moradas y azules caen del cielo sobre el usuario, que brilla. */
const cosmicpower: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 24)
    for (let i = 0; i < 10; i += 1) {
      const t = (progress * 1.3 + seeds[i]) % 1
      if (progress > 0.85) break
      const at = { x: c.user.x - 30 + seeds[i + 10] * 60, y: c.user.y - 70 + t * 60 }
      paint.dot(at.x, at.y, 3, i % 2 ? '#a878f8' : '#78a8f8')
      paint.dot(at.x - 3, at.y + 1, 1, '#ffffff')
      paint.dot(at.x + 4, at.y + 1, 1, '#ffffff')
    }
    const glow = phase(progress, 0.55, 1)
    if (glow > 0 && glow < 1) ring(paint, c.user, 12 + glow * 12, '#a878f8', 3, 16, progress * 5)
  },
}

/** Patada Salto Alta: el pie sube muy alto y cae en picado sobre el objetivo. */
const highjumpkick: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const rise = phase(progress, 0.05, 0.35)
    const dive = phase(progress, 0.35, 0.6)
    if (progress < 0.6) {
      const peak = { x: c.target.x - 20, y: c.target.y - 80 }
      const at = dive > 0 ? lerpPoint(peak, c.target, dive) : lerpPoint({ x: c.target.x - 40, y: c.target.y }, peak, rise)
      boot(paint, at, 3, '#c03028', '#f08070')
    }
    burst(paint, c.target, phase(progress, 0.6, 0.9), '#c03028', '#f8f8f8', 10, 32)
  },
  shake: shakeTarget(0.6, 0.85, 3),
}

/** Psicocorte: hojas de energía rosa, en media luna, vuelan y cortan al objetivo. */
const psychocut: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, k * 0.08, 0.45 + k * 0.08)
      if (t > 0 && t < 1) crescent(paint, along(c, t, 10), heading, 18, '#f858a8', '#f8c8e0')
    }
    burst(paint, c.target, phase(progress, 0.6, 0.9), '#f858a8', '#f8c8e0', 6, 22)
  },
  shake: shakeTarget(0.55, 0.85),
}

// ---------- octava tanda (30/10/2026): los 20 siguientes por uso ----------

/** Meteorobola: una bola sube fuera de la pantalla y cae sobre el objetivo. */
const weatherball: Effect = {
  duration: 850,
  draw(screenPaint, progress, c) {
    const paint = clipped(screenPaint, c)
    const up = phase(progress, 0.05, 0.35)
    const down = phase(progress, 0.4, 0.65)
    if (progress < 0.35) orb(paint, { x: c.user.x, y: c.user.y - up * 140 }, 10, c.color, c.light)
    else if (progress < 0.65) orb(paint, { x: c.target.x, y: c.target.y - 140 + down * 140 }, 10, c.color, c.light)
    burst(paint, c.target, phase(progress, 0.65, 0.95), c.color, c.light, 10, 30)
  },
  shake: shakeTarget(0.65, 0.9),
}

/** Poder Pasado: rocas flotan girando alrededor del usuario y salen hacia el objetivo. */
const ancientpower: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const orbit = phase(progress, 0, 0.4)
      const fly = phase(progress, 0.4 + i * 0.05, 0.75 + i * 0.05)
      const angle = (i / 4) * Math.PI * 2 + progress * 10
      const around = { x: c.user.x + Math.cos(angle) * 26 * orbit, y: c.user.y - 16 + Math.sin(angle) * 12 * orbit }
      if (fly >= 1) continue
      rock(paint, fly > 0 ? lerpPoint(around, c.target, fly) : around, 5)
    }
    burst(paint, c.target, phase(progress, 0.75, 1), '#a08848', '#d8c090', 8, 26)
  },
  shake: shakeTarget(0.75, 0.98),
}

/** Alud: bloques de nieve caen desde arriba sobre el objetivo y lo sepultan. */
const avalanche: Effect = {
  duration: 900,
  draw(screenPaint, progress, c) {
    const paint = clipped(screenPaint, c)
    for (let i = 0; i < 5; i += 1) {
      const t = phase(progress, i * 0.08, 0.45 + i * 0.08)
      if (t <= 0 || t >= 1) continue
      const x = c.target.x - 30 + i * 15
      const y = -10 + t * (c.target.y + 10 + (i % 2) * 6)
      for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) paint.dot(x + dx, y + dy, 3, dy < -3 ? '#ffffff' : '#c8e0f0')
    }
    for (let i = 0; i < 6; i += 1) {
      const t = phase(progress, 0.6, 1)
      if (t > 0 && t < 1) snowflake(paint, { x: c.target.x - 30 + i * 12, y: c.target.y + 10 - t * 20 }, '#a8d8f8')
    }
  },
  shake: (progress) => (inPhase(progress, 0.35, 0.85) ? { who: 'target', dx: 0, dy: Math.round(Math.sin(progress * 80) * 3) } : null),
}

/** Nitrocarga: el usuario se envuelve en llamas y embiste dejando una estela de fuego. */
const flamecharge: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    flames(paint, c.user, phase(progress, 0, 0.3), seeds)
    const dash = phase(progress, 0.25, 0.6)
    if (dash > 0 && dash < 1) {
      for (let k = 0; k < 4; k += 1) orb(paint, lerpPoint(c.user, c.target, Math.max(0, dash - k * 0.08)), 8 - k * 2, '#f87830', '#f8d050')
    }
    burst(paint, c.target, phase(progress, 0.6, 0.9), '#f87830', '#f8d050', 8, 26)
  },
  shake: shakeTarget(0.6, 0.85),
}

/** Carámbano en píxel: rombo alargado de hielo, la punta hacia abajo. */
function icicle(paint: Painter, center: Point): void {
  for (let y = -12; y <= 12; y += 3) {
    const half = Math.max(0, Math.round((12 - Math.abs(y)) / 3))
    for (let x = -half; x <= half; x += 1) paint.dot(center.x + x * 2, center.y + y, 2, x < 0 ? '#ffffff' : '#88c8f0')
  }
}

/** Chuzos: carámbanos caen desde arriba y se clavan en el objetivo. */
const iciclecrash: Effect = {
  duration: 850,
  draw(screenPaint, progress, c) {
    const paint = clipped(screenPaint, c)
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.1, 0.4 + i * 0.1)
      if (t > 0 && t < 1) icicle(paint, { x: c.target.x - 16 + i * 16, y: -10 + t * (c.target.y + 10) })
    }
    shards(paint, c.target, phase(progress, 0.5, 0.95), seeds, '#c8e8f8', 30)
  },
  shake: shakeTarget(0.4, 0.8, 3),
}

/** Relajo: el usuario se tumba (zetas) y lo envuelve un brillo verde de curación. */
const slackoff: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    sleepZ(paint, { x: c.user.x + 14, y: c.user.y - 36 - phase(progress, 0, 0.8) * 14 }, 2, '#f8f8f8')
    const glow = phase(progress, 0.3, 1)
    if (glow > 0 && glow < 1) ring(paint, c.user, 26 - glow * 14, '#78e078', 3, 18, progress * 6)
  },
}

/** Pétalos que caen o giran (Danza Pétalo): rombos rosas. */
function petal(paint: Painter, center: Point, k: number): void {
  diamond(paint, center, 3, k % 2 ? '#f878a8' : '#f8a8c8', '#f8e0e8')
}

/** Danza Pétalo: un remolino de pétalos rosas sale del usuario y baila alrededor del objetivo. */
const petaldance: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    for (let i = 0; i < 14; i += 1) {
      const t = phase(progress, i * 0.02, 0.5 + i * 0.02)
      const swirl = phase(progress, 0.5, 1)
      if (t <= 0 || swirl >= 1) continue
      const angle = i * 0.9 + progress * 12
      const center = t < 1 ? along(c, t, 24) : c.target
      const radius = t < 1 ? 12 : 28 - swirl * 12
      petal(paint, { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius * 0.6 }, i)
    }
  },
  shake: shakeTarget(0.5, 0.95),
}

/** Rugido: ondas de sonido enormes salen del usuario y empujan al objetivo fuera. */
const roar: Effect = {
  duration: 900,
  draw(screenPaint, progress, c) {
    const paint = clipped(screenPaint, c)
    const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
    for (let k = 0; k < 4; k += 1) {
      const t = phase(progress, k * 0.1, k * 0.1 + 0.55)
      if (t <= 0 || t >= 1) continue
      const at = along(c, t)
      for (let s = -3; s <= 3; s += 1) {
        const angle = heading + s * 0.3
        paint.dot(at.x + Math.cos(angle) * (14 + t * 14), at.y + Math.sin(angle) * (14 + t * 14), 3, k % 2 ? '#f8f8f8' : '#d0d8e0')
      }
    }
  },
  shake: (progress) => (inPhase(progress, 0.5, 0.95) ? { who: 'target', dx: Math.round(phase(progress, 0.5, 0.95) * 6), dy: 0 } : null),
}

/** Sombra Vil: la sombra del usuario repta por el suelo hasta el objetivo y lo golpea desde abajo. */
const shadowsneak: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const creep = phase(progress, 0.05, 0.45)
    if (creep > 0 && progress < 0.6) {
      const from = { x: c.user.x, y: c.user.y + 16 }
      const to = { x: c.target.x, y: c.target.y + 16 }
      beam(paint, from, lerpPoint(from, to, creep), 1, '#302838', '#504078', 5, 2)
    }
    const strike = phase(progress, 0.45, 0.75)
    if (strike > 0 && strike < 1) beam(paint, { x: c.target.x, y: c.target.y + 18 }, { x: c.target.x, y: c.target.y - 30 }, strike, '#504078', '#a890d0', 5)
  },
  shake: shakeTarget(0.5, 0.8),
}

/** Deslumbrar: unos ojos amarillos destellan y lanzan rayos que paralizan al objetivo. */
const glare: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    if (progress > 0.9) return
    const eyes = { x: c.user.x, y: c.user.y - 34 }
    const blink = Math.floor(progress * 12) % 3 !== 0
    for (const dx of [-8, 8]) if (blink) diamond(paint, { x: eyes.x + dx, y: eyes.y }, 3, '#f8c818', '#ffffff')
    const ray = phase(progress, 0.3, 0.7)
    if (ray > 0 && ray < 1) for (const dy of [-6, 6]) beam(paint, eyes, lerpPoint(eyes, { x: c.target.x, y: c.target.y + dy }, ray), 1, '#f8e070', '#ffffff', 2)
  },
  shake: shakeTarget(0.6, 0.85),
}

/** Canto Mortal: notas oscuras flotan sobre todos los Pokémon del campo. */
const perishsong: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    for (const who of [c.user, c.target]) {
      for (let i = 0; i < 3; i += 1) {
        const t = (progress * 1.2 + i / 3) % 1
        const note = { x: who.x - 20 + i * 20 + Math.sin(t * 6 + i) * 4, y: who.y - 30 - t * 30 }
        paint.dot(note.x, note.y, 4, '#504078')
        for (let k = 1; k <= 3; k += 1) paint.dot(note.x + 3, note.y - k * 3, 2, '#504078')
      }
    }
  },
}

/** Reserva: orbes de energía blanca se juntan y entran en el usuario. */
const stockpile: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 6; i += 1) {
      const t = phase(progress, i * 0.06, 0.5 + i * 0.06)
      if (t <= 0 || t >= 1) continue
      const angle = (i / 6) * Math.PI * 2
      const radius = (1 - t) * 50
      orb(paint, { x: c.user.x + Math.cos(angle) * radius, y: c.user.y - 10 + Math.sin(angle) * radius * 0.7 }, 4, '#f8f0c8', '#ffffff')
    }
    const glow = phase(progress, 0.7, 1)
    if (glow > 0 && glow < 1) orb(paint, c.user, 6 + glow * 6, '#f8f0c8', '#ffffff')
  },
}

/** Defensa Férrea: placas metálicas cubren al usuario y un reflejo las recorre. */
const irondefense: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const cover = phase(progress, 0, 0.45)
    const shine = phase(progress, 0.45, 0.85)
    if (progress > 0.95) return
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        if ((row * 4 + col) / 16 > cover) continue
        const at = { x: c.user.x - 18 + col * 12, y: c.user.y - 34 + row * 12 }
        const lit = shine > 0 && Math.abs((col + row) / 6 - shine) < 0.15
        for (let dy = 0; dy < 9; dy += 3) for (let dx = 0; dx < 9; dx += 3) paint.dot(at.x + dx, at.y + dy, 3, lit ? '#ffffff' : dy === 0 ? '#e0e0f0' : '#a8a8c0')
      }
    }
  },
}

/** Luz Lunar: una luna creciente aparece sobre el usuario y caen rayos de luz suave. */
const moonlight: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    const moon = { x: c.user.x, y: c.user.y - 64 }
    const show = phase(progress, 0, 0.3)
    for (let y = -10; y <= 10; y += 2) {
      for (let x = -10; x <= 10; x += 2) {
        const inside = x * x + y * y <= 100 * show
        const bite = (x - 5) * (x - 5) + (y + 2) * (y + 2) <= 64 * show
        if (inside && !bite) paint.dot(moon.x + x, moon.y + y, 2, '#f8f0c8')
      }
    }
    const rays = phase(progress, 0.3, 0.9)
    for (let k = -2; k <= 2; k += 1) {
      for (let d = 14; d < 14 + rays * 44; d += 4) paint.dot(moon.x + k * 6 + k * d * 0.15, moon.y + d, 2, '#f8f8e0')
    }
  },
}

/** Juego Sucio: el objetivo se golpea a sí mismo con su propia fuerza: un puño oscuro sale de él y vuelve. */
const foulplay: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const out = phase(progress, 0.05, 0.35)
    const back = phase(progress, 0.35, 0.6)
    if (progress < 0.6) {
      const away = { x: c.target.x, y: c.target.y - 40 }
      fist(paint, back > 0 ? lerpPoint(away, c.target, back) : lerpPoint(c.target, away, out), 3, '#302838', '#e83030')
    }
    burst(paint, c.target, phase(progress, 0.6, 0.9), '#302838', '#e83030', 8, 26)
  },
  shake: shakeTarget(0.6, 0.85, 3),
}

/** Recurrente: semillas disparadas en ráfaga, en línea recta (se repite en cada golpe). */
const bulletseed: Effect = {
  duration: 550,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.07, 0.4 + i * 0.07)
      if (t > 0 && t < 1) orb(paint, lerpPoint(c.user, c.target, t), 5, '#a07838', '#d8b070')
    }
    burst(paint, c.target, phase(progress, 0.55, 0.85), '#58a838', '#c8f0a0', 6, 22)
  },
  shake: shakeTarget(0.5, 0.8),
}

/** Afilagarras: tres garras se afilan sobre el usuario con un destello en cada punta. */
const honeclaws: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    if (progress > 0.92) return
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, k * 0.1, k * 0.1 + 0.4)
      if (t <= 0) continue
      const from = { x: c.user.x - 14 + k * 12, y: c.user.y - 50 }
      beam(paint, from, { x: from.x + 8, y: from.y + 26 }, Math.min(1, t), '#c8c8d8', '#ffffff', 3)
      if (t >= 1 && Math.floor(progress * 16 + k) % 2) star(paint, from, 4, '#ffffff')
    }
  },
}

/** Frío Polar: un bloque de hielo encierra al objetivo y estalla en esquirlas. */
const sheercold: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 20)
    const freeze = phase(progress, 0.05, 0.55)
    if (freeze > 0 && progress < 0.7) {
      const half = { x: 28, y: 30 }
      for (let x = -half.x; x <= half.x; x += 3) {
        if (Math.abs(x) / half.x > freeze) continue
        paint.dot(c.target.x + x, c.target.y - half.y, 3, '#c8e8f8')
        paint.dot(c.target.x + x, c.target.y + half.y - 10, 3, '#88c8f0')
      }
      for (let y = -half.y; y <= half.y - 10; y += 3) {
        if (Math.abs(y) / half.y > freeze) continue
        paint.dot(c.target.x - half.x, c.target.y + y, 3, '#ffffff')
        paint.dot(c.target.x + half.x, c.target.y + y, 3, '#88c8f0')
      }
    }
    shards(paint, c.target, phase(progress, 0.65, 1), seeds, '#c8e8f8', 50)
  },
  shake: shakeTarget(0.6, 0.85, 3),
}

/** Tajo Cruzado: dos golpes de canto de mano se cruzan en aspa sobre el objetivo. */
const crosschop: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const first = phase(progress, 0.05, 0.4)
    const second = phase(progress, 0.2, 0.55)
    if (first > 0 && first < 1) beam(paint, { x: c.target.x - 30, y: c.target.y - 30 }, { x: c.target.x + 30, y: c.target.y + 30 }, first, '#e88038', '#f8d8b0', 5)
    if (second > 0 && second < 1) beam(paint, { x: c.target.x + 30, y: c.target.y - 30 }, { x: c.target.x - 30, y: c.target.y + 30 }, second, '#e88038', '#f8d8b0', 5)
    burst(paint, c.target, phase(progress, 0.55, 0.85), '#e88038', '#f8f8f8', 8, 28)
  },
  shake: shakeTarget(0.4, 0.8, 3),
}

/** Enrosque: una espiral morada se enrosca alrededor del usuario y se aprieta. */
const coil: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    if (progress > 0.95) return
    const tighten = phase(progress, 0, 0.7)
    for (let k = 0; k < 64; k += 1) {
      const t = k / 64
      const angle = t * Math.PI * 6 + progress * 8
      const radius = 30 - tighten * 12
      paint.dot(c.user.x + Math.cos(angle) * radius, c.user.y + 10 - t * 54 + Math.sin(angle) * 6, 3, Math.sin(angle) > 0 ? '#c878f8' : '#9040a0')
    }
  },
}

// ---------- estados y objetos (sobre el Pokémon que los sufre: `user` y `target` son él; decisiones de Jose del 23/10/2026) ----------

/** Quemado: llamas que suben por el Pokémon, que se encoge de dolor. */
const burned: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 6; i += 1) {
      const t = phase(progress, seeds[i] * 0.4, seeds[i] * 0.4 + 0.55)
      if (t <= 0 || t >= 1) continue
      const x = c.target.x - 22 + seeds[i + 6] * 44
      const height = 8 + Math.round(seeds[i + 10 > 15 ? i : i + 10] * 8)
      for (let y = 0; y < height; y += 3) {
        const color = y > height - 4 ? '#f8e050' : y > height / 2 ? '#f88830' : '#e04020'
        paint.dot(x + Math.round(Math.sin(y + progress * 30)), c.target.y + 20 - t * 34 - y, 3, color)
      }
    }
  },
  shake: shakeTarget(0.1, 0.7),
}

/** Paralizado: chispas amarillas que crepitan alrededor del Pokémon, que se queda rígido y tiembla. */
const paralyzed: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    if (Math.floor(progress * 20) % 3 === 2 || progress > 0.9) return
    const seeds = seedsFor(c, 12)
    for (let i = 0; i < 4; i += 1) {
      const angle = seeds[i] * Math.PI * 2 + Math.floor(progress * 6)
      let from = { x: c.target.x + Math.cos(angle) * 24, y: c.target.y + Math.sin(angle) * 20 }
      for (let k = 0; k < 3; k += 1) {
        const to = { x: from.x + (k % 2 ? -5 : 5), y: from.y + 6 }
        beam(paint, from, to, 1, '#f8e030', '#f8f8a8', 2)
        from = to
      }
    }
  },
  shake: (progress) => (progress < 0.85 ? { who: 'target', dx: Math.round(Math.sin(progress * 120)), dy: 0 } : null),
}

/** Letra Z en píxel. */
function sleepZ(paint: Painter, at: Point, size: number, color: string): void {
  for (let i = 0; i < 4; i += 1) {
    paint.dot(at.x + i * size, at.y, size, color)
    paint.dot(at.x + i * size, at.y + 3 * size, size, color)
    paint.dot(at.x + (3 - i) * size, at.y + i * size, size, color)
  }
}

/** Dormido: zetas que salen de la cabeza y suben meciéndose. */
const asleep: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.2, i * 0.2 + 0.6)
      if (t <= 0 || t >= 1) continue
      sleepZ(paint, { x: c.target.x + 10 + t * 18 + Math.sin(t * 7) * 3, y: c.target.y - 22 - t * 26 }, 2 + Math.round(t), t < 0.7 ? '#f8f8f8' : '#a8b8f8')
    }
  },
}

/** Congelado: cristales de hielo que encierran al Pokémon y brillan. */
const frozen: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const grow = phase(progress, 0, 0.45)
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2
      const radius = 30 - grow * 8
      diamond(paint, { x: c.target.x + Math.cos(angle) * radius, y: c.target.y + Math.sin(angle) * radius * 0.8 }, 2 + Math.round(grow * 3), '#98d8f8', '#f8f8f8')
    }
    if (inPhase(progress, 0.5, 0.65)) orb(paint, c.target, 10, '#c8f0f8', '#ffffff')
  },
  shake: shakeTarget(0.45, 0.7),
}

/** Confuso: pájaros (estrellitas) que giran sobre la cabeza; el Pokémon se tambalea. */
const confused: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    if (progress > 0.92) return
    for (let i = 0; i < 3; i += 1) {
      const angle = progress * Math.PI * 4 + (i / 3) * Math.PI * 2
      star(paint, { x: c.target.x + Math.cos(angle) * 20, y: c.target.y - 30 + Math.sin(angle) * 6 }, 4, i % 2 ? '#f8e050' : '#f8f8c8')
    }
  },
  shake: (progress) => (progress < 0.85 ? { who: 'target', dx: Math.round(Math.sin(progress * 18) * 3), dy: 0 } : null),
}

/** Baya en píxel con un mordisco de `bites` (0 entera, 3 casi comida). */
function berryArt(paint: Painter, center: Point, bites: number): void {
  const rows = ['...##...', '..####..', '.######.', '########', '########', '.######.', '..####..']
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] !== '#' || x >= 8 - bites * 2) continue
      paint.dot(center.x + (x - 4) * 2, center.y + (y - 3) * 2, 2, y < 2 ? '#f8a8b8' : '#e83858')
    }
  })
  if (bites < 3) paint.dot(center.x - 1, center.y - 10, 2, '#48b048')
}

/** Baya que sube una característica: aparece sobre el Pokémon, se la come a bocados y le suben las flechas rojas. */
const berry: Effect = {
  duration: 1000,
  draw(paint, progress, c) {
    if (progress < 0.5) berryArt(paint, { x: c.target.x, y: c.target.y - 34 }, Math.floor(phase(progress, 0.15, 0.5) * 4))
    const rise = phase(progress, 0.5, 1)
    if (rise > 0 && rise < 1) statUp.draw(paint, rise, c)
  },
}

/** Maldición: sin ser Fantasma, un aura oscura sobre el usuario (las subidas y la bajada salen con sus mensajes); siendo Fantasma, un clavo maldito cae sobre el objetivo. */
const curse: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const self = c.user.x === c.target.x && c.user.y === c.target.y
    if (self) {
      // Las flechas de subir y bajar van con sus mensajes: aquí, un aura oscura que se cierra sobre el usuario.
      for (let k = 0; k < 3; k += 1) {
        const t = phase(progress, k * 0.2, k * 0.2 + 0.5)
        if (t > 0 && t < 1) ring(paint, c.user, 30 - t * 20, k % 2 ? '#9870c8' : '#583878', 3, 16, progress * 3)
      }
      return
    }
    const fall = phase(progress, 0.1, 0.5)
    if (progress < 0.75) {
      const tip = { x: c.target.x, y: lerp(c.target.y - 70, c.target.y - 6, fall) }
      for (let y = 0; y < 22; y += 2) paint.dot(tip.x - 1, tip.y - y, 3, y < 4 ? '#d0d0e0' : '#787088')
      for (let x = -4; x <= 4; x += 2) paint.dot(tip.x + x, tip.y - 22, 3, '#9870c8')
    }
    burst(paint, c.target, phase(progress, 0.5, 0.9), '#583878', '#9870c8', 8, 26)
  },
  shake: (progress) => (progress > 0.5 && progress < 0.9 ? { who: 'target', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : null),
}

/** Estados (`status:<id>`), bayas (`item:berry`) y cambios de características (`stat:up`, `stat:down`): se animan con su mensaje sobre quien los sufre. */
export const CONDITION_EFFECTS: Record<string, Effect> = {
  'status:brn': burned,
  'status:psn': toxic,
  'status:par': paralyzed,
  'status:slp': asleep,
  'status:frz': frozen,
  'status:confusion': confused,
  'item:berry': berry,
  'stat:up': statUp,
  'stat:down': statDown,
}

/** Los movimientos con animación propia: los 60 más usados entre rivales y pool del jugador (tres tandas de 20, 22 y 23/10/2026) y Maldición. */

// ---------- tanda 9: los que usan los rivales de la campaña de Hoenn (Jose, 13/11/2026); valen también en el diario ----------

const shakeUser = (start: number, end: number, amplitude = 2) => (progress: number): Shake | null =>
  inPhase(progress, start, end) ? { who: 'user', dx: Math.round(Math.sin(progress * 90) * amplitude), dy: 0 } : null
const shakeScreen = (start: number, end: number, amplitude = 3) => (progress: number): Shake | null =>
  inPhase(progress, start, end) ? { who: 'screen', dx: Math.round(Math.sin(progress * 70) * amplitude), dy: Math.round(Math.cos(progress * 53) * 1) } : null

/** Golpe de cuerpo: el impacto crece según `size` y salta en `rays` rayos; con `screen`, tiembla la pantalla. */
const bodyHit = (size: number, rays: number, color: string, light: string, screen = false): Effect => ({
  duration: 650,
  draw(paint, progress, c) {
    if (inPhase(progress, 0.1, 0.35)) orb(paint, c.target, Math.round(size * (0.5 + phase(progress, 0.1, 0.35))), light, '#ffffff')
    burst(paint, c.target, phase(progress, 0.25, 0.8), color, light, rays, size * 3)
    shards(paint, c.target, phase(progress, 0.35, 0.95), seedsFor(c, 12), color, size * 3)
  },
  shake: screen ? shakeScreen(0.25, 0.7) : shakeTarget(0.25, 0.7, Math.min(4, Math.round(size / 4))),
})

/** Placaje: un impacto blanco seco. */
const tackle = bodyHit(8, 6, '#f8f8f8', '#ffffff')
/** Golpe Cabeza: impacto con estrellitas que giran. */
const headbutt: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    bodyHit(9, 6, '#f8d850', '#f8f8d8').draw(paint, progress, c)
    if (progress > 0.4) for (let i = 0; i < 3; i += 1) star(paint, { x: c.target.x + Math.cos(progress * 12 + i * 2.1) * 18, y: c.target.y - 22 + Math.sin(progress * 12 + i * 2.1) * 5 }, 3, '#f8e070')
  },
  shake: shakeTarget(0.25, 0.7, 3),
}
const bodyslam = bodyHit(12, 10, '#d0d0d8', '#ffffff')
const takedown = bodyHit(11, 8, '#e8a868', '#f8e0c0')
const strength = bodyHit(14, 10, '#c08048', '#f0c890', true)
const steelwing: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const wing = phase(progress, 0, 0.45)
    for (let k = 0; k < 4; k += 1) crescent(paint, along(c, Math.max(0, wing - k * 0.08), 6), Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x), 10 + k * 2, '#a8a8c8', '#f0f0f8')
    bodyHit(9, 6, '#b8b8d0', '#ffffff').draw(paint, Math.max(0, (progress - 0.35) / 0.65), c)
  },
  shake: shakeTarget(0.45, 0.8),
}
const spark: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    sparks(paint, c.user, phase(progress, 0, 0.35), 5)
    bodyHit(9, 8, '#f8d030', '#f8f8a0').draw(paint, Math.max(0, (progress - 0.3) / 0.7), c)
    sparks(paint, c.target, phase(progress, 0.45, 0.95), 7)
  },
  shake: shakeTarget(0.45, 0.85),
}

/** Varios golpes pequeños seguidos sobre el objetivo, dibujando `mark` en cada uno. */
const flurry = (hits: number, mark: (paint: Painter, at: Point, t: number, c: FxContext) => void, duration = 750): Effect => ({
  duration,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, hits * 2)
    for (let i = 0; i < hits; i += 1) {
      const t = phase(progress, i / (hits + 1), (i + 1.6) / (hits + 1))
      if (t <= 0 || t >= 1) continue
      mark(paint, { x: c.target.x - 14 + seeds[i] * 28, y: c.target.y - 14 + seeds[i + hits] * 28 }, t, c)
    }
  },
  shake: shakeTarget(0.1, 0.85),
})
const furyattack = flurry(4, (paint, at, t) => { for (let k = 0; k < 4; k += 1) paint.dot(at.x - 6 + k * 3 + t * 4, at.y - 6 + k * 3 + t * 4, 3, k % 2 ? '#f8f8f8' : '#c8c8c8') })
const armthrust = flurry(4, (paint, at, t) => fist(paint, at, 0.6 + t * 0.3, '#f8c890', '#f8f0d8'))
const crabhammer = flurry(2, (paint, at, t) => { fist(paint, at, 0.9, '#e86040', '#f8b090'); ring(paint, at, 6 + t * 10, '#6890f0', 2, 10) }, 700)

/** Golpe de mano en vertical (Golpe Kárate, Sísmico). */
const karatechop: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.4)
    for (let k = 0; k < 8; k += 1) paint.dot(c.target.x - 10 + k * 3, c.target.y - 26 + t * 26 + k * 2, 3, k % 2 ? '#f8f8f8' : '#f8c890')
    burst(paint, c.target, phase(progress, 0.35, 0.8), '#c03028', '#f8a8a0', 6, 22)
  },
  shake: shakeTarget(0.35, 0.7, 3),
}
const vitalthrow: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const spin = phase(progress, 0, 0.5)
    for (let i = 0; i < 6; i += 1) paint.dot(c.target.x + Math.cos(spin * 9 + i) * 20, c.target.y + Math.sin(spin * 9 + i) * 12, 3, '#f8f8f8')
    burst(paint, { x: c.target.x, y: c.target.y + 8 }, phase(progress, 0.45, 0.9), '#c03028', '#f8a8a0', 8, 26)
  },
  shake: shakeTarget(0.45, 0.85, 3),
}
const seismictoss: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const up = phase(progress, 0, 0.4)
    const down = phase(progress, 0.4, 0.6)
    const y = c.target.y - up * 30 + down * 30
    ring(paint, { x: c.target.x, y }, 8, '#c8c8f8', 2, 12, progress * 20)
    if (progress > 0.55) burst(paint, { x: c.target.x, y: c.target.y + 10 }, phase(progress, 0.55, 0.95), '#a08848', '#e0c890', 10, 30)
  },
  shake: shakeScreen(0.55, 0.85),
}
const counter: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    if (inPhase(progress, 0, 0.3)) ring(paint, c.user, 14 - phase(progress, 0, 0.3) * 8, '#f8a8a0', 2, 12)
    if (inPhase(progress, 0.3, 0.55)) beam(paint, c.user, c.target, phase(progress, 0.3, 0.55), '#c03028', '#f8a8a0', 3)
    fist(paint, c.target, 0.9, '#c03028', '#f8c8c0')
    burst(paint, c.target, phase(progress, 0.5, 0.95), '#c03028', '#f8a8a0', 8, 26)
  },
  shake: shakeTarget(0.5, 0.85, 3),
}
const reversal: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let i = 0; i < 6; i += 1) paint.dot(c.user.x + Math.cos(progress * 10 + i) * (24 - progress * 18), c.user.y + Math.sin(progress * 10 + i) * (24 - progress * 18), 3, '#f8f8f8')
    if (progress > 0.45) { fist(paint, c.target, 1, '#c03028', '#f8c8c0'); burst(paint, c.target, phase(progress, 0.45, 0.95), '#c03028', '#f8a8a0', 10, 30) }
  },
  shake: shakeTarget(0.45, 0.85, 3),
}
const flail: Effect = { ...flurry(5, (paint, at, t) => burst(paint, at, t, '#f8f8f8', '#f8d850', 6, 12), 800) }
const shadowpunch: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.5)
    if (progress < 0.5) for (let k = 0; k < 3; k += 1) fist(paint, along(c, Math.max(0, t - k * 0.12)), 0.8, '#705898', '#a890f0')
    burst(paint, c.target, phase(progress, 0.45, 0.9), '#705898', '#c8b0f8', 8, 24)
  },
  shake: shakeTarget(0.45, 0.8),
}
const needlearm = flurry(5, (paint, at, t) => { for (let k = 0; k < 4; k += 1) paint.dot(at.x + k * 2 - t * 6, at.y - k * 2 + t * 6, 2, k % 2 ? '#78c850' : '#c8f0a0') }, 750)
const feintattack: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    if (inPhase(progress, 0.05, 0.4) && Math.floor(progress * 30) % 2 === 0) orb(paint, c.user, 10, '#705848', '#a89080')
    if (progress > 0.4) { burst(paint, c.target, phase(progress, 0.4, 0.85), '#705848', '#c8b0a0', 6, 22); shards(paint, c.target, phase(progress, 0.45, 0.95), seedsFor(c, 10), '#403028') }
  },
  shake: shakeTarget(0.4, 0.75),
}
const slashMove: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    for (let line = 0; line < 3; line += 1) {
      const t = phase(progress, line * 0.12, 0.35 + line * 0.12)
      if (t <= 0 || t >= 1) continue
      for (let k = 0; k < 10 * t; k += 1) paint.dot(c.target.x - 18 + line * 8 + k * 3, c.target.y - 20 + k * 3, 2, k % 3 ? '#f8f8f8' : '#c8c8d8')
    }
  },
  shake: shakeTarget(0.3, 0.75),
}

/** Rodadas (Desenrollar, Bola Hielo): el usuario rueda hacia el objetivo dejando polvo o escarcha. */
const rolling = (color: string, light: string, trail: string): Effect => ({
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.55)
    const at = along(c, t, 4)
    if (progress < 0.6) { orb(paint, at, 9, color, light); for (let k = 1; k < 5; k += 1) paint.dot(lerp(c.user.x, at.x, 1 - k * 0.15), lerp(c.user.y, at.y, 1 - k * 0.15) + 8, 2, trail) }
    burst(paint, c.target, phase(progress, 0.5, 0.95), color, light, 8, 24)
  },
  shake: shakeTarget(0.5, 0.85, 3),
})
const rollout = rolling('#b8a038', '#e8d890', '#c8b890')
const iceball = rolling('#98d8d8', '#f0f8f8', '#d8f0f8')

/** Rocas que caen sobre el objetivo (Lanzarrocas, Tumba Rocas) o que lo rodean al final. */
const fallingRocks = (count: number, ring_ = false): Effect => ({
  duration: 800,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, count * 2)
    for (let i = 0; i < count; i += 1) {
      const t = phase(progress, i * 0.08, 0.4 + i * 0.08)
      if (t <= 0) continue
      const x = c.target.x - 18 + seeds[i] * 36
      const y = Math.min(c.target.y + (ring_ ? 18 : 6), c.target.y - 50 + t * 56)
      rock(paint, { x, y }, ring_ && t >= 1 ? 6 : 5)
    }
    if (progress > 0.5) shards(paint, c.target, phase(progress, 0.5, 0.95), seeds, '#a08848', 24)
  },
  shake: shakeTarget(0.35, 0.8, 3),
})
const rockthrow = fallingRocks(3)
const rocktomb = fallingRocks(6, true)
const magnitude: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.8)
    for (let k = 0; k < 10; k += 1) paint.dot(c.target.x - 40 + k * 9, c.target.y + 24 + Math.sin(k + progress * 20) * 3 * t, 3, k % 2 ? '#e0c068' : '#a08848')
    shards(paint, { x: c.target.x, y: c.target.y + 20 }, phase(progress, 0.3, 0.95), seedsFor(c, 10), '#a08848', 30)
  },
  shake: shakeScreen(0.05, 0.85, 4),
}
const explosionAt = (big: boolean): Effect => ({
  duration: 800,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    if (inPhase(progress, 0.05, 0.25)) orb(paint, c.user, big ? 16 : 12, '#f8f8f8', '#ffffff')
    burst(paint, c.user, phase(progress, 0.15, 0.7), '#f08030', '#f8d850', big ? 14 : 10, big ? 60 : 44)
    flames(paint, c.user, phase(progress, 0.2, 0.9), seeds)
    if (progress > 0.35) burst(paint, c.target, phase(progress, 0.35, 0.9), '#f08030', '#f8f8a0', 8, 26)
  },
  shake: shakeScreen(0.15, 0.8, big ? 5 : 4),
})
const selfdestruct = explosionAt(false)

// Especiales.
const watergun: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.6)
    for (let k = 0; k < 6; k += 1) { const at = along(c, Math.max(0, t - k * 0.06), 10); if (progress < 0.7) orb(paint, at, 3, '#6890f0', '#c8e0f8') }
    if (progress > 0.55) ring(paint, c.target, 6 + phase(progress, 0.55, 1) * 16, '#6890f0', 2, 12)
  },
  shake: shakeTarget(0.55, 0.85),
}
const waterpulse: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.6)
    if (progress < 0.65) for (let r = 0; r < 3; r += 1) ring(paint, along(c, t), 4 + r * 4 + Math.sin(progress * 30) * 1, r % 2 ? '#a8c8f8' : '#6890f0', 2, 12)
    for (let r = 0; r < 3; r += 1) ring(paint, c.target, phase(progress, 0.55 + r * 0.08, 1) * 26, '#6890f0', 2, 16)
  },
  shake: shakeTarget(0.55, 0.85),
}
const waterspout: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const up = phase(progress, 0, 0.35)
    for (let k = 0; k < 8; k += 1) paint.dot(c.user.x - 6 + (k % 3) * 6, c.user.y - up * 50 + k * 4, 3, k % 2 ? '#c8e0f8' : '#6890f0')
    const seeds = seedsFor(c, 12)
    for (let i = 0; i < 8; i += 1) { const t = phase(progress, 0.35 + i * 0.04, 0.75 + i * 0.03); if (t > 0 && t < 1) orb(paint, { x: c.target.x - 24 + seeds[i] * 48, y: c.target.y - 50 + t * 56 }, 4, '#6890f0', '#c8e0f8') }
  },
  shake: shakeTarget(0.45, 0.9, 3),
}
const aurorabeam: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const colors = ['#f87878', '#f8e070', '#78f878', '#78c8f8', '#c878f8']
    const t = phase(progress, 0.05, 0.6)
    if (t > 0 && progress < 0.8) beam(paint, c.user, lerpPoint(c.user, c.target, t), 1, colors[Math.floor(progress * 15) % 5], '#ffffff', 4, 3)
    ring(paint, c.target, phase(progress, 0.55, 0.95) * 20, '#98d8d8', 2, 12)
  },
  shake: shakeTarget(0.55, 0.85),
}
const psybeam: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.6)
    for (let k = 0; k < 6; k += 1) { const at = along(c, Math.max(0, t - k * 0.08)); if (progress < 0.75) ring(paint, at, 5 + Math.sin(progress * 20 + k) * 2, k % 2 ? '#f8a8c8' : '#f85888', 2, 10) }
  },
  shake: shakeTarget(0.55, 0.85),
}
const extrasensory: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let r = 0; r < 3; r += 1) ring(paint, c.target, 30 - phase(progress, r * 0.15, 0.6 + r * 0.1) * 26, r % 2 ? '#f8a8c8' : '#f85888', 2, 14, progress * 10)
    if (inPhase(progress, 0.55, 0.75)) orb(paint, c.target, 9, '#f8c8e0', '#ffffff')
  },
  shake: shakeTarget(0.55, 0.85),
}
const nightshade: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const grow = phase(progress, 0, 0.5)
    for (let i = 0; i < 10; i += 1) paint.dot(c.target.x + Math.cos(i * 0.63 + progress * 4) * 26 * grow, c.target.y + Math.sin(i * 0.63 + progress * 4) * 20 * grow, 4, i % 2 ? '#403050' : '#705898')
    if (progress > 0.5) orb(paint, c.target, 6, '#202030', '#705898')
  },
  shake: shakeTarget(0.5, 0.85),
}
const dragonbreath: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.6)
    const seeds = seedsFor(c, 12)
    for (let k = 0; k < 10; k += 1) { const at = along(c, Math.max(0, t - k * 0.04)); if (progress < 0.75) paint.dot(at.x + (seeds[k] - 0.5) * 10, at.y + (seeds[k + 1] - 0.5) * 10, 3, k % 3 ? '#7038f8' : '#78f878') }
    burst(paint, c.target, phase(progress, 0.55, 0.95), '#7038f8', '#a890f8', 8, 22)
  },
  shake: shakeTarget(0.55, 0.85),
}
const smog: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 12)
    for (let i = 0; i < 8; i += 1) { const t = phase(progress, i * 0.04, 0.6 + i * 0.03); if (t > 0) orb(paint, { x: lerp(c.user.x, c.target.x, t) + (seeds[i] - 0.5) * 24, y: lerp(c.user.y, c.target.y, t) + (seeds[i + 4] - 0.5) * 18 }, 5, '#806080', '#a888a8') }
  },
  shake: shakeTarget(0.5, 0.85),
}
const sonicboom: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.6)
    const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
    if (progress < 0.65) for (let k = 0; k < 3; k += 1) crescent(paint, along(c, Math.max(0, t - k * 0.1)), heading, 8 + k * 3, '#c8c8c8', '#f8f8f8')
    ring(paint, c.target, phase(progress, 0.55, 0.95) * 22, '#f8f8f8', 2, 14)
  },
  shake: shakeTarget(0.55, 0.85),
}
const shockwave: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    for (let r = 0; r < 3; r += 1) ring(paint, c.user, phase(progress, r * 0.1, 0.5 + r * 0.1) * 40, '#f8d030', 2, 16)
    const t = phase(progress, 0.3, 0.6)
    if (t > 0 && progress < 0.75) beam(paint, c.user, lerpPoint(c.user, c.target, t), 1, '#f8d030', '#f8f8a0', 3, 5)
    sparks(paint, c.target, phase(progress, 0.55, 0.95), 7)
  },
  shake: shakeTarget(0.55, 0.85),
}
const hyperbeam: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    if (inPhase(progress, 0, 0.25)) for (let i = 0; i < 8; i += 1) paint.dot(c.user.x + Math.cos(i) * 20 * (1 - phase(progress, 0, 0.25)), c.user.y + Math.sin(i) * 20 * (1 - phase(progress, 0, 0.25)), 3, '#f8d850')
    const t = phase(progress, 0.2, 0.45)
    if (t > 0 && progress < 0.85) { beam(paint, c.user, lerpPoint(c.user, c.target, t), 1, '#f8f8f8', '#f8d850', 7); beam(paint, c.user, lerpPoint(c.user, c.target, t), 1, '#f8a030', '#f8f8f8', 3) }
    burst(paint, c.target, phase(progress, 0.45, 0.95), '#f8a030', '#f8f8a0', 12, 36)
  },
  shake: shakeScreen(0.45, 0.9, 4),
}

// De estado.
const statPulse = (who: 'user' | 'target', color: string, light: string, up: boolean): Effect => ({
  duration: 700,
  draw(paint, progress, c) {
    const center = who === 'user' ? c.user : c.target
    ring(paint, center, 8 + Math.sin(progress * Math.PI) * 16, color, 2, 16, progress * 6)
    for (let i = 0; i < 3; i += 1) arrow(paint, { x: center.x - 16 + i * 16, y: center.y + (up ? 18 - progress * 36 : -18 + progress * 36) }, up, light)
  },
})
const harden = statPulse('user', '#b8b8d0', '#f0f0f8', true)
const defensecurl: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    ring(paint, c.user, 24 - phase(progress, 0, 0.6) * 12, '#e8c890', 3, 14)
    if (progress > 0.5) ring(paint, c.user, 12, '#f8f0d8', 2, 12, progress * 10)
  },
}
const amnesia: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const y = c.user.y - 30 - Math.sin(progress * 6) * 3
    if (progress > 0.1) for (let k = 0; k < 5; k += 1) paint.dot(c.user.x + 10 + k * 2, y + (k < 3 ? k * 2 : 4 - (k - 3) * 2), 3, '#f85888')
    if (progress > 0.3) paint.dot(c.user.x + 14, y + 12, 3, '#f85888')
    ring(paint, c.user, 14 + progress * 6, '#f8a8c8', 2, 12, progress * 8)
  },
}
const bellydrum: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const beat = Math.floor(progress * 8)
    if (beat % 2 === 0) ring(paint, c.user, 10 + (progress * 8 - beat) * 10, '#f8f8f8', 2, 12)
    for (let i = 0; i < 3; i += 1) arrow(paint, { x: c.user.x - 16 + i * 16, y: c.user.y + 18 - progress * 36 }, true, '#f87878')
  },
  shake: shakeUser(0, 0.8, 2),
}
const howl: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let r = 0; r < 3; r += 1) { const t = phase(progress, r * 0.15, 0.6 + r * 0.15); if (t > 0 && t < 1) crescent(paint, { x: c.user.x, y: c.user.y - 10 }, -Math.PI / 2, 8 + t * 22, '#f8f8f8', '#f8d850') }
    for (let i = 0; i < 2; i += 1) arrow(paint, { x: c.user.x - 10 + i * 20, y: c.user.y + 18 - progress * 36 }, true, '#f87878')
  },
}
const safeguard: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    wall(paint, c, progress, '#78c8f8', '#e0f0f8')
    for (let i = 0; i < 4; i += 1) if ((progress * 4 + i * 0.25) % 1 < 0.5) star(paint, { x: c.user.x - 20 + i * 13, y: c.user.y - 24 + (i % 2) * 10 }, 3, '#f8f8f8')
  },
}
const grudge: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) wisp(paint, { x: c.user.x - 16 + i * 16, y: c.user.y - 10 - phase(progress, i * 0.1, 0.8) * 24 }, Math.floor(progress * 20) + i, '#705898', '#c8b0f8')
  },
}
const leer: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    if (inPhase(progress, 0.1, 0.6)) for (const dx of [-8, 8]) { paint.dot(c.user.x + dx - 3, c.user.y - 12, 3, '#f83030'); paint.dot(c.user.x + dx, c.user.y - 12, 3, '#f8f8f8'); paint.dot(c.user.x + dx + 3, c.user.y - 12, 3, '#f83030') }
    for (let i = 0; i < 3; i += 1) arrow(paint, { x: c.target.x - 16 + i * 16, y: c.target.y - 18 + progress * 36 }, false, '#6890f0')
  },
  shake: shakeTarget(0.4, 0.7, 1),
}
const sandattack: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 12; i += 1) { const t = phase(progress, i * 0.02, 0.55 + i * 0.02); if (t > 0 && t < 1) paint.dot(lerp(c.user.x, c.target.x, t) + (seeds[i] - 0.5) * 20, lerp(c.user.y + 16, c.target.y, t) + (seeds[i + 4] - 0.5) * 14, 2, i % 2 ? '#e0c068' : '#c0a050') }
  },
}
const smokescreen: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.45)
    if (progress < 0.5) orb(paint, along(c, t, 18), 4, '#505050', '#808080')
    const grow = phase(progress, 0.45, 0.9)
    for (let i = 0; i < 7; i += 1) orb(paint, { x: c.target.x + Math.cos(i * 0.9) * 18 * grow, y: c.target.y + Math.sin(i * 0.9) * 14 * grow }, Math.round(4 + grow * 4), '#303030', '#606060')
  },
}
const cottonspore: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    for (let i = 0; i < 10; i += 1) { const t = phase(progress, i * 0.03, 0.75 + i * 0.02); if (t > 0 && t < 1) orb(paint, { x: lerp(c.user.x, c.target.x, t) + Math.sin(t * 8 + i) * 8, y: lerp(c.user.y, c.target.y, t) - 10 + (seeds[i] - 0.5) * 20 }, 3, '#f8f8f8', '#ffffff') }
  },
}
const supersonic: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
    for (let k = 0; k < 4; k += 1) { const t = phase(progress, k * 0.1, 0.55 + k * 0.1); if (t > 0 && t < 1) crescent(paint, along(c, t), heading, 6 + t * 6, '#f8d850', '#f8f8c0') }
  },
}
const swagger: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    if (inPhase(progress, 0, 0.5)) for (let i = 0; i < 2; i += 1) star(paint, { x: c.user.x - 10 + i * 20, y: c.user.y - 24 }, 3, '#f8d850')
    for (let i = 0; i < 3; i += 1) arrow(paint, { x: c.target.x - 16 + i * 16, y: c.target.y + 18 - progress * 36 }, true, '#f87878')
    if (progress > 0.5) for (let i = 0; i < 3; i += 1) paint.dot(c.target.x + Math.cos(progress * 16 + i * 2.1) * 14, c.target.y - 26 + Math.sin(progress * 16 + i * 2.1) * 4, 3, '#f8f8a0')
  },
}
const sweetkiss: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.6)
    const heart = (at: Point, color: string) => { for (const [dx, dy] of [[-3, -2], [3, -2], [-5, 0], [5, 0], [0, 0], [-3, 2], [3, 2], [0, 4]]) paint.dot(at.x + dx, at.y + dy, 3, color) }
    if (progress < 0.7) heart(along(c, t, 12), '#f878a8')
    if (progress > 0.55) for (let i = 0; i < 3; i += 1) paint.dot(c.target.x + Math.cos(progress * 16 + i * 2.1) * 14, c.target.y - 26 + Math.sin(progress * 16 + i * 2.1) * 4, 3, '#f8f8a0')
  },
}
const teeterdance: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (const center of [c.user, c.target]) for (let i = 0; i < 3; i += 1) paint.dot(center.x + Math.cos(progress * 14 + i * 2.1) * 14, center.y - 26 + Math.sin(progress * 14 + i * 2.1) * 4, 3, '#f8f8a0')
  },
  shake: shakeTarget(0, 0.9, 3),
}
const attract: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const heart = (at: Point, color: string) => { for (const [dx, dy] of [[-3, -2], [3, -2], [-5, 0], [5, 0], [0, 0], [-3, 2], [3, 2], [0, 4]]) paint.dot(at.x + dx, at.y + dy, 3, color) }
    for (let k = 0; k < 3; k += 1) { const t = phase(progress, k * 0.12, 0.55 + k * 0.12); if (t > 0 && t < 1) heart(along(c, t, 10 + k * 4), k % 2 ? '#f8a8c8' : '#f85888') }
    if (progress > 0.6) for (let i = 0; i < 4; i += 1) heart({ x: c.target.x + Math.cos(i * 1.6 + progress * 6) * 20, y: c.target.y + Math.sin(i * 1.6 + progress * 6) * 14 }, '#f85888')
  },
}
const torment: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) if ((progress * 3 + i * 0.25) % 1 < 0.6) { const at = { x: c.target.x - 18 + i * 12, y: c.target.y - 26 + (i % 2) * 6 }; paint.dot(at.x, at.y, 3, '#c03028'); paint.dot(at.x + 3, at.y + 3, 3, '#c03028'); paint.dot(at.x + 3, at.y - 3, 3, '#c03028') }
  },
  shake: shakeTarget(0.2, 0.8, 1),
}
const block: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.5)
    for (let k = -3; k <= 3; k += 1) { paint.dot(c.target.x + k * 4, c.target.y - 20 + t * 20, 3, '#c03028'); paint.dot(c.target.x - 14 + t * 14 + k, c.target.y + k * 4, 3, '#c03028') }
    if (progress > 0.5) ring(paint, c.target, 22, '#c03028', 2, 16)
  },
}
const mirrormove: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    for (let k = 0; k < 6; k += 1) paint.dot(c.user.x - 10 + k * 4, c.user.y - 20 + k * 4, 3, (Math.floor(progress * 12) + k) % 3 ? '#c8e0f8' : '#ffffff')
    if (progress > 0.4) ring(paint, c.user, phase(progress, 0.4, 1) * 24, '#f8f8f8', 2, 14)
  },
}


// ---------- tandas 10 a 12 (Jose, 10/12/2026): los 60 movimientos del Árbol sin animación propia más usados ----------

/** Corazón en píxel (Encanto, Beso Drenaje). */
function heart(paint: Painter, at: Point, color: string): void {
  for (const [dx, dy] of [[-3, -2], [3, -2], [-5, 0], [5, 0], [0, 0], [-3, 2], [3, 2], [0, 4]]) paint.dot(at.x + dx, at.y + dy, 3, color)
}

/** Nota musical (Canon). */
function note(paint: Painter, at: Point, color: string): void {
  for (let k = 0; k < 4; k += 1) paint.dot(at.x + 4, at.y - 10 + k * 3, 2, color)
  paint.dot(at.x + 6, at.y - 10, 2, color)
  orb(paint, at, 3, color, color)
}

/** Orbes que vuelven del objetivo al usuario (absorber vida: Chupavidas, Asta Drenaje, Beso Drenaje). */
function drainBack(paint: Painter, c: FxContext, t: number, color: string, light: string, count = 5): void {
  if (t <= 0 || t >= 1) return
  for (let i = 0; i < count; i += 1) {
    const k = clamp01(t * 1.4 - i * 0.1)
    if (k <= 0 || k >= 1) continue
    const at = along({ ...c, user: c.target, target: c.user }, k, 14 + (i % 3) * 8)
    paint.dot(at.x, at.y, 4, i % 2 ? light : color)
  }
}

/** Ondas de sonido en arcos que van del usuario al objetivo (Vozarrón, Alarido, Chirrido). */
function soundWaves(paint: Painter, c: FxContext, progress: number, color: string, light: string, jagged = false): void {
  const heading = Math.atan2(c.target.y - c.user.y, c.target.x - c.user.x)
  for (let i = 0; i < 4; i += 1) {
    const t = phase(progress, i * 0.12, i * 0.12 + 0.55)
    if (t <= 0 || t >= 1) continue
    const center = along(c, t)
    for (let k = -3; k <= 3; k += 1) {
      const angle = heading + k * 0.3
      const r = 10 + t * 6 + (jagged && k % 2 ? 4 : 0)
      paint.dot(center.x + Math.cos(angle) * r - Math.cos(heading) * 10, center.y + Math.sin(angle) * r - Math.sin(heading) * 10, 3, i % 2 ? light : color)
    }
  }
}

/** Escudo de seis lados alrededor del usuario, con colores alternos (Detección, Manto Espejo). */
function hexShield(paint: Painter, c: FxContext, progress: number, colors: readonly [string, string]): void {
  const radius = 14 + 24 * phase(progress, 0, 0.35)
  const color = Math.floor(progress * 10) % 2 ? colors[0] : colors[1]
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2
    const b = ((i + 1) / 6) * Math.PI * 2
    beam(paint, { x: c.user.x + Math.cos(a) * radius, y: c.user.y + Math.sin(a) * radius }, { x: c.user.x + Math.cos(b) * radius, y: c.user.y + Math.sin(b) * radius }, 1, color, '#f8f8f8', 3)
  }
}

/** Pluma en diagonal (Danza Pluma, Despejar). */
function feather(paint: Painter, at: Point, tilt: number, color: string): void {
  for (let k = -3; k <= 3; k += 1) {
    paint.dot(at.x + k * 2, at.y + k * tilt, 2, color)
    if (Math.abs(k) < 3) paint.dot(at.x + k * 2 + tilt, at.y + k * tilt - 2, 2, '#f8f8f8')
  }
}

/** Red pegajosa extendida bajo el objetivo (Red Viscosa). */
function web(paint: Painter, center: Point, radius: number, color: string): void {
  for (let spoke = 0; spoke < 6; spoke += 1) {
    const angle = (spoke / 6) * Math.PI * 2
    for (let r = 2; r <= radius; r += 3) paint.dot(center.x + Math.cos(angle) * r, center.y + Math.sin(angle) * r * 0.45, 1, color)
  }
  for (let r = 6; r <= radius; r += 7) ring({ dot: (x, y, size, col) => paint.dot(x, center.y + (y - center.y) * 0.45, size, col) }, center, r, color, 1, 18)
}

/** Grieta que se abre en el suelo bajo un punto (Fisura, Excavar). */
function crack(paint: Painter, center: Point, open: number, color: string): void {
  for (let k = -6; k <= 6; k += 1) {
    const x = center.x + k * 5
    const y = center.y + ((k * 7) % 3) - 1
    const depth = Math.round((1 - Math.abs(k) / 7) * 8 * open)
    for (let d = 0; d <= depth; d += 2) paint.dot(x, y + d, 3, d > depth - 3 ? '#201810' : color)
  }
}

// Tanda 10.

/** Desarme: una mano oscura barre al objetivo y le salta el objeto. */
const knockoff: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const swipe = phase(progress, 0.05, 0.4)
    if (swipe > 0 && swipe < 1) for (let k = 0; k < 6; k += 1) paint.dot(c.target.x + 24 - swipe * 48 + k * 2, c.target.y - 12 + k * 4, 4, k % 2 ? '#705848' : '#a08878')
    burst(paint, c.target, phase(progress, 0.35, 0.7), '#705848', '#d8c8b8', 6, 22)
    const fly = phase(progress, 0.4, 0.95)
    if (fly > 0 && fly < 1) itemIcon(paint, { x: c.target.x + (c.target.x > c.user.x ? 1 : -1) * fly * 40, y: c.target.y - 10 - Math.sin(fly * Math.PI) * 30 + fly * 30 }, '#f8d030')
  },
  shake: shakeTarget(0.35, 0.7, 3),
}

/** Despejar: un viento grisáceo barre el campo de lado a lado y arrastra plumas. */
const defog: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 30)
    // De un Pokémon al otro con margen, sin medidas fijas: el lienzo del Árbol mide 400 y el del diario 256.
    const left = Math.min(c.user.x, c.target.x) - 40
    const span = Math.abs(c.target.x - c.user.x) + 60
    const top = Math.min(c.user.y, c.target.y) - 50
    for (let i = 0; i < 15; i += 1) {
      const x = left + ((seeds[i] + progress * 1.3) % 1) * span
      const y = top + seeds[i + 15] * (Math.abs(c.target.y - c.user.y) + 90) + Math.sin(progress * 10 + i) * 4
      for (let k = 0; k < 4; k += 1) paint.dot(x - k * 5, y, 3, k ? '#c8c8d0' : '#f8f8f8')
      if (i % 5 === 0) feather(paint, { x: x + 8, y: y - 6 }, 1, '#e8e8f0')
    }
  },
}

/** Vendetta: un aura oscura con un anillo rojo que se cierra sobre el objetivo y revienta. */
const payback: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const close = phase(progress, 0, 0.45)
    if (close > 0 && close < 1) ring(paint, c.target, 36 - close * 28, '#c83838', 3, 14, progress * 4)
    if (progress < 0.5) ring(paint, c.user, 14 + progress * 10, '#584838', 2, 12)
    burst(paint, c.target, phase(progress, 0.45, 0.9), '#403028', '#c83838', 10, 32)
  },
  shake: shakeTarget(0.45, 0.85, 3),
}

/** Brillo Mágico: destellos rosas y blancos llenan la pantalla desde el usuario. */
const dazzlinggleam: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 40)
    const spread = phase(progress, 0, 0.6)
    // Hacia el lado del objetivo y hasta él, sin medidas fijas de pantalla.
    const reach = c.target.x - c.user.x
    for (let i = 0; i < 20; i += 1) {
      const at = { x: c.user.x + (seeds[i] * 1.2 - 0.2) * reach * spread, y: c.user.y - 30 + (seeds[i + 20] - 0.5) * 120 * spread }
      if (Math.floor(progress * 14 + i) % 3 !== 0) star(paint, at, 4, i % 2 ? '#f8c8e0' : '#f8f8f8')
    }
    burst(paint, c.target, phase(progress, 0.5, 0.95), '#f890c0', '#f8f8f8', 8, 26)
  },
  shake: shakeTarget(0.5, 0.85),
}

/** Fuerza Lunar: una luna rosa aparece sobre el usuario y lanza un haz de luz al objetivo. */
const moonblast: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const moon = { x: c.user.x + 10, y: Math.max(14, c.user.y - 56) }
    const show = phase(progress, 0, 0.3)
    if (progress < 0.8) {
      orb(paint, moon, Math.round(4 + 8 * show), '#f8a8d0', '#f8f0f8')
      if (show >= 1) for (let i = 0; i < 6; i += 1) paint.dot(moon.x + Math.cos(i + progress * 8) * 16, moon.y + Math.sin(i + progress * 8) * 16, 2, '#f8f8f8')
    }
    const shot = phase(progress, 0.35, 0.65)
    if (shot > 0 && shot < 1) beam(paint, moon, c.target, shot, '#f890c0', '#f8f8f8', 4)
    burst(paint, c.target, phase(progress, 0.62, 0.98), '#f890c0', '#f8e8f0', 10, 32)
  },
  shake: shakeTarget(0.62, 0.92, 3),
}

/** Carantoña: una nube de polvo sobre el objetivo de la que salen golpes, estrellas y corazones. */
const playrough: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 24)
    if (inPhase(progress, 0.05, 0.85)) {
      for (let i = 0; i < 8; i += 1) orb(paint, { x: c.target.x - 18 + seeds[i] * 36 + Math.sin(progress * 20 + i) * 3, y: c.target.y - 8 + seeds[i + 8] * 20 }, 5, '#e8d8e0', '#f8f8f8')
      for (let i = 0; i < 3; i += 1) {
        const t = (progress * 4 + i / 3) % 1
        const at = { x: c.target.x - 20 + seeds[i + 16] * 40, y: c.target.y - 10 - t * 26 }
        if (i % 2) heart(paint, at, '#f878a8')
        else star(paint, at, 4, '#f8e070')
      }
    }
  },
  shake: shakeTarget(0.05, 0.85, 3),
}

/** Hidroariete: el usuario embiste cubierto de agua y salpica al chocar. */
const liquidation: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const charge = phase(progress, 0, 0.4)
    if (charge > 0 && charge < 1) ring(paint, along(c, charge), 14, '#6890f0', 3, 14, progress * 10)
    bodyHit(10, 8, '#4878e8', '#c8e0f8').draw(paint, phase(progress, 0.35, 1), c)
    const splash = phase(progress, 0.45, 0.95)
    if (splash > 0 && splash < 1) for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI; paint.dot(c.target.x + Math.cos(a) * splash * 30, c.target.y - Math.sin(a) * splash * 30 + splash * splash * 20, 3, '#98c8f8') }
  },
  shake: shakeTarget(0.4, 0.8, 3),
}

/** Onda Tóxica: olas de veneno salen del usuario y rompen sobre el objetivo. */
const sludgewave: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    // Olas que salen del usuario y avanzan hasta el objetivo (sin medidas fijas: el lienzo del Árbol es más ancho).
    soundWaves(paint, c, progress, '#9040a0', '#c878d8')
    if (progress < 0.5) ring(paint, c.user, 12 + progress * 40, '#9040a0', 3, 18)
    const seeds = seedsFor(c, 12)
    shards(paint, c.target, phase(progress, 0.5, 0.95), seeds, '#a050b8', 26)
  },
  shake: shakeScreen(0.3, 0.8, 2),
}

/** Gigaimpacto: el usuario carga a toda velocidad y el choque sacude la pantalla. */
const gigaimpact: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    if (progress < 0.25) ring(paint, c.user, 20 - progress * 40, '#f8f8f8', 3, 14)
    speedLines(paint, c, phase(progress, 0.2, 0.5), 5, '#f8d8a8')
    explosionAt(true).draw(paint, phase(progress, 0.48, 1), c)
  },
  shake: shakeScreen(0.48, 0.9, 4),
}

/** Mismodestino: una sombra une al usuario con el objetivo como una cadena. */
const destinybond: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const frame = Math.floor(progress * 16)
    const link = phase(progress, 0.15, 0.6)
    for (let k = 0; k < 10; k += 1) {
      const t = (k + 0.5) / 10
      if (t > link) break
      const at = along(c, t, 18)
      ring(paint, { x: at.x, y: at.y + Math.sin(progress * 12 + k) * 2 }, 3, k % 2 ? '#705898' : '#a890d0', 2, 6)
    }
    if (progress < 0.9) {
      wisp(paint, { x: c.user.x, y: c.user.y - 24 }, frame, '#705898', '#c8b8e8')
      if (link >= 1) wisp(paint, { x: c.target.x, y: c.target.y - 24 }, frame + 1, '#705898', '#c8b8e8')
    }
  },
}

/** Manto Espejo: un escudo de espejo irisado envuelve al usuario y refleja destellos. */
const mirrorcoat: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    hexShield(paint, c, progress, ['#f8a8d8', '#a8d8f8'])
    if (progress > 0.4) for (let i = 0; i < 4; i += 1) star(paint, { x: c.user.x - 24 + ((progress * 3 + i * 0.25) % 1) * 48, y: c.user.y - 18 + i * 10 }, 3, '#f8f8f8')
  },
}

/** Lanza Mugre: pegotes de mugre lanzados en arco que revientan sobre el objetivo. */
const gunkshot: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.5)
      if (t > 0 && t < 1) orb(paint, along(c, t, 30 - i * 8), 6 - i, '#783888', '#b878c8')
    }
    const seeds = seedsFor(c, 16)
    shards(paint, c.target, phase(progress, 0.55, 1), seeds, '#9050a8', 30)
    if (inPhase(progress, 0.55, 0.9)) orb(paint, { x: c.target.x, y: c.target.y + 4 }, 10, '#783888', '#c890d8')
  },
  shake: shakeTarget(0.55, 0.9, 3),
}

/** Canon: notas musicales que bailan del usuario al objetivo. */
const round: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.12, i * 0.12 + 0.55)
      if (t > 0 && t < 1) note(paint, { x: along(c, t).x, y: along(c, t, 16).y + Math.sin(t * 12 + i) * 6 }, i % 2 ? '#f8d030' : '#78a8f8')
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), '#f8d030', '#f8f8f8', 6, 20)
  },
  shake: shakeTarget(0.6, 0.9),
}

/** Liofilización: se forman cristales de hielo alrededor del objetivo y lo congelan de golpe. */
const freezedry: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const close = phase(progress, 0, 0.55)
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + progress * 2
      const r = 40 - close * 28
      if (progress < 0.65) snowflake(paint, { x: c.target.x + Math.cos(a) * r, y: c.target.y + Math.sin(a) * r * 0.8 }, i % 2 ? '#a8e0f8' : '#f8f8f8')
    }
    if (inPhase(progress, 0.55, 0.95)) {
      for (let y = -16; y <= 16; y += 4) for (let x = -14; x <= 14; x += 4) if (Math.abs(x) + Math.abs(y) < 22) paint.dot(c.target.x + x, c.target.y + y, 3, (x + y) % 8 === 0 ? '#f8f8f8' : '#98d8f0')
    }
  },
  shake: shakeTarget(0.55, 0.85, 2),
}

/** Lanzamiento: el usuario arroja su objeto en arco contra el objetivo. */
const fling: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.55)
    if (t > 0 && t < 1) itemIcon(paint, along(c, t, 36), '#f8d030')
    bodyHit(9, 6, '#f8d030', '#f8f8d8').draw(paint, phase(progress, 0.5, 1), c)
  },
  shake: shakeTarget(0.55, 0.85, 3),
}

/** Vozarrón: ondas de sonido enormes que sacuden al objetivo. */
const hypervoice: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    soundWaves(paint, c, progress, '#f8f8f8', '#f8d8a8')
    if (progress < 0.6) ring(paint, c.user, 10 + (progress * 5 % 1) * 12, '#f8e8c8', 2, 12)
  },
  shake: (progress) => (inPhase(progress, 0.35, 0.95) ? { who: 'target', dx: Math.round(Math.sin(progress * 80) * 3), dy: 0 } : null),
}

/** Detección: un destello en los ojos del usuario y un escudo de vigilancia. */
const detect: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    if (progress < 0.25) for (const dx of [-6, 6]) { paint.dot(c.user.x + dx, c.user.y - 16, 3, '#f8f8f8'); burst(paint, { x: c.user.x + dx, y: c.user.y - 16 }, progress * 4, '#f8c850', '#f8f8f8', 4, 10) }
    if (progress >= 0.2) hexShield(paint, c, (progress - 0.2) / 0.8, ['#f8c850', '#f89838'])
  },
}

/** Puño Meteoro: un puño de acero cae del cielo como un meteoro con estela. */
const meteormash: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.5)
    const at = { x: c.target.x - 40 + t * 40, y: lerp(-10, c.target.y, t * t) }
    if (t > 0 && t < 1) {
      for (let k = 1; k <= 5; k += 1) paint.dot(at.x - k * 6, at.y - k * 8 * t, 3, k % 2 ? '#f8e070' : '#c8c8e0')
      fist(paint, at, 1, '#a8a8c8', '#f0f0f8')
    }
    burst(paint, c.target, phase(progress, 0.5, 0.95), '#c8c8e0', '#f8f070', 10, 32)
  },
  shake: shakeTarget(0.5, 0.85, 4),
}

/** Cuerpo Pesado: el usuario salta y cae con todo su peso; tiembla la pantalla. */
const heavyslam: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const jump = phase(progress, 0, 0.5)
    if (jump > 0 && jump < 1) {
      const at = along(c, jump, 50)
      for (let k = 0; k < 4; k += 1) paint.dot(at.x - 8 + k * 5, at.y + 10, 3, '#a8a8c0')
    }
    if (inPhase(progress, 0.5, 0.9)) for (let i = 0; i < 10; i += 1) paint.dot(c.target.x - 30 + i * 6, c.target.y + 26 - phase(progress, 0.5, 0.9) * 10 * (i % 3), 3, '#c8b898')
    bodyHit(14, 10, '#a8a8c0', '#f8f8f8', true).draw(paint, phase(progress, 0.45, 1), c)
  },
  shake: shakeScreen(0.5, 0.85, 4),
}

/** Última Palabra: marcas de enfado sobre el objetivo y el usuario se va a toda prisa. */
const partingshot: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    torment.draw(paint, Math.min(0.99, progress * 1.4), c)
    const away = phase(progress, 0.5, 0.95)
    if (away > 0 && away < 1) for (let k = 0; k < 4; k += 1) { const x = c.user.x + (c.user.x < c.target.x ? -1 : 1) * (10 + k * 8 + away * 20); paint.dot(x, c.user.y - 12 + k * 8, 3, '#f8f8f8'); paint.dot(x + 4, c.user.y - 12 + k * 8, 2, '#c8c8c8') }
    if (progress > 0.4) for (let i = 0; i < 2; i += 1) arrow(paint, { x: c.target.x - 8 + i * 16, y: c.target.y - 14 + phase(progress, 0.4, 1) * 30 }, false, '#6890f0')
  },
}

// Tanda 11.

/** Chupavidas: un mordisco y la vida del objetivo vuelve al usuario en orbes rojos. */
const leechlife: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    if (progress < 0.45) jaws(paint, c.target, phase(progress, 0.05, 0.35), 2, '#d8d070')
    drainBack(paint, c, phase(progress, 0.4, 0.95), '#e04848', '#f8a8a8')
  },
  shake: shakeTarget(0.3, 0.55),
}

/** Infortunio: sombras moradas giran alrededor del objetivo con un ojo que parpadea. */
const hex: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const frame = Math.floor(progress * 16)
    for (let i = 0; i < 4; i += 1) {
      const a = progress * 8 + (i / 4) * Math.PI * 2
      wisp(paint, { x: c.target.x + Math.cos(a) * 26, y: c.target.y + Math.sin(a) * 14 }, frame + i, '#704898', '#c8a8e8')
    }
    if (inPhase(progress, 0.4, 0.9) && frame % 4 !== 0) {
      for (let x = -6; x <= 6; x += 3) paint.dot(c.target.x + x, c.target.y - 30 + Math.abs(x) / 3, 3, '#f8f8f8')
      paint.dot(c.target.x - 1, c.target.y - 30, 3, '#c83838')
    }
  },
  shake: shakeTarget(0.4, 0.9),
}

/** Esfera Aural: una esfera de energía azul se forma en el usuario y vuela hasta el objetivo. */
const aurasphere: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const charge = phase(progress, 0, 0.35)
    const travel = phase(progress, 0.35, 0.7)
    if (progress < 0.7) {
      const center = lerpPoint(c.user, c.target, travel)
      orb(paint, center, Math.round(5 + 7 * charge), '#3878e8', '#c8e0f8')
      ring(paint, center, 12 + 4 * charge, '#78a8f8', 2, 12, progress * 10)
    }
    burst(paint, c.target, phase(progress, 0.7, 1), '#3878e8', '#c8e0f8', 10, 34)
  },
  shake: shakeTarget(0.7, 0.95, 3),
}

/** Represión Metal: el usuario brilla en plata y devuelve el daño en un haz metálico. */
const metalburst: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    if (progress < 0.35) ring(paint, c.user, 10 + progress * 40, '#c8c8e0', 3, 16)
    const t = phase(progress, 0.3, 0.6)
    if (t > 0 && t < 1) for (const off of [-6, 0, 6]) beam(paint, { x: c.user.x, y: c.user.y + off }, { x: c.target.x, y: c.target.y + off }, t, '#a8a8c8', '#f8f8f8', 3)
    burst(paint, c.target, phase(progress, 0.6, 0.95), '#a8a8c8', '#f8f8f8', 12, 34)
  },
  shake: shakeTarget(0.6, 0.9, 3),
}

/** Red Viscosa: el usuario lanza una red que queda tendida bajo el objetivo. */
const stickyweb: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.5)
    const landing = { x: c.target.x, y: c.target.y + 30 }
    if (t > 0 && t < 1) {
      const at = { x: lerp(c.user.x, landing.x, t), y: lerp(c.user.y, landing.y, t) - Math.sin(t * Math.PI) * 40 }
      web(paint, at, 6 + t * 10, '#f8f8f8')
    } else if (t >= 1) web(paint, landing, 28, '#e8e8e8')
  },
}

/** Veneno X: dos tajos morados en aspa sobre el objetivo. */
const crosspoison: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    for (const [dir, start] of [[1, 0.05], [-1, 0.25]] as const) {
      const t = phase(progress, start, start + 0.3)
      for (let k = 0; k < 10 * t; k += 1) paint.dot(c.target.x - 18 * dir + k * 4 * dir, c.target.y - 18 + k * 4, 3, k % 2 ? '#c878d8' : '#9040a0')
    }
    shards(paint, c.target, phase(progress, 0.5, 0.95), seedsFor(c, 12), '#b868c8', 24)
  },
  shake: shakeTarget(0.2, 0.7),
}

/** Multiataque: un golpe con un destello del color del tipo del movimiento. */
const multiattack: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    if (progress < 0.35) for (let i = 0; i < 3; i += 1) ring(paint, c.user, 22 - progress * 50 + i * 4, i % 2 ? c.light : c.color, 2, 12)
    speedLines(paint, c, phase(progress, 0.2, 0.45), 3, c.light)
    bodyHit(11, 10, c.color, c.light).draw(paint, phase(progress, 0.4, 1), c)
  },
  shake: shakeTarget(0.45, 0.8, 3),
}

/** Encanto: corazones que flotan hacia el objetivo y le bajan el ataque. */
const charm: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let k = 0; k < 3; k += 1) { const t = phase(progress, k * 0.1, 0.5 + k * 0.1); if (t > 0 && t < 1) heart(paint, along(c, t, 14 + k * 4), k % 2 ? '#f8a8c8' : '#f878a8') }
    if (progress > 0.55) for (let i = 0; i < 3; i += 1) arrow(paint, { x: c.target.x - 14 + i * 14, y: c.target.y - 16 + phase(progress, 0.55, 1) * 28 }, false, '#6890f0')
  },
}

/** Asta Drenaje: una cornada y el usuario absorbe la energía en orbes verdes. */
const hornleech: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.35)
    if (t > 0 && t < 1) for (let k = 0; k < 5; k += 1) { const at = along(c, Math.min(1, t * 0.9 + k * 0.02)); paint.dot(at.x - k * 2, at.y + k, 3, k ? '#c8a878' : '#f8f8f8') }
    burst(paint, c.target, phase(progress, 0.3, 0.6), '#78c850', '#d8f8b8', 6, 22)
    drainBack(paint, c, phase(progress, 0.5, 0.98), '#58a838', '#c8f098')
  },
  shake: shakeTarget(0.3, 0.55, 3),
}

/** Deseo Cura: estrellas suben del usuario, que se desvanece en un anillo de luz. */
const healingwish: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.6)
      if (t > 0 && t < 1) star(paint, { x: c.user.x - 18 + i * 12, y: c.user.y - 10 - t * 70 }, 4, i % 2 ? '#f8e070' : '#f8c8e0')
    }
    const fade = phase(progress, 0.5, 1)
    if (fade > 0 && fade < 1) ring(paint, c.user, 26 - fade * 22, '#f8f8f8', 2, 16, progress * 8)
  },
}

/** Púas Tóxicas: púas moradas que caen y se quedan bajo el objetivo. */
const toxicspikes: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.1, i * 0.1 + 0.55)
      if (t <= 0) continue
      const landing = { x: c.target.x - 30 + i * 20, y: c.target.y + 30 }
      const at = t >= 1 ? landing : { x: lerp(c.user.x, landing.x, t), y: lerp(c.user.y, landing.y, t) - Math.sin(t * Math.PI) * 40 }
      for (let k = 0; k < 3; k += 1) paint.dot(at.x - 3, at.y - k * 3, 3, k === 2 ? '#e0b8f0' : '#9040a0')
      paint.dot(at.x - 8, at.y, 3, '#9040a0')
      paint.dot(at.x + 2, at.y, 3, '#9040a0')
    }
  },
}

/** Amago: el usuario finta en un borrón y golpea por sorpresa. */
const feint: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    if (progress < 0.35) for (let k = 0; k < 3; k += 1) ring(paint, { x: c.user.x + Math.sin(progress * 40 + k) * 8, y: c.user.y }, 10 + k * 4, '#d8d8e0', 2, 10)
    speedLines(paint, c, phase(progress, 0.25, 0.5), 3, '#f8f8f8')
    bodyHit(7, 6, '#f8f8f8', '#ffffff').draw(paint, phase(progress, 0.45, 1), c)
  },
  shake: shakeTarget(0.5, 0.75),
}

/** Arraigo: raíces crecen bajo el usuario y se hunden en el suelo. */
const ingrain: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const grow = phase(progress, 0, 0.7)
    for (let i = 0; i < 5; i += 1) {
      const x = c.user.x - 24 + i * 12
      const length = Math.round(24 * grow * (i % 2 ? 0.8 : 1))
      for (let y = 0; y < length; y += 3) paint.dot(x + Math.sin(y * 0.4 + i) * 3, c.user.y + 22 + y * 0.8, 3, y % 6 ? '#886838' : '#58a038')
    }
    if (progress > 0.6) ring(paint, c.user, 14 + (progress - 0.6) * 20, '#78c850', 2, 12)
  },
}

/** Triataque: tres bolas (fuego, hielo y rayo) giran en triángulo hasta el objetivo. */
const triattack: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const travel = phase(progress, 0, 0.6)
    const colors = [['#f08030', '#f8d070'], ['#98d8d8', '#f8f8f8'], ['#f8d030', '#f8f8a0']] as const
    if (progress < 0.65) for (let i = 0; i < 3; i += 1) {
      const a = progress * 10 + (i / 3) * Math.PI * 2
      const center = lerpPoint(c.user, c.target, travel)
      orb(paint, { x: center.x + Math.cos(a) * 14, y: center.y + Math.sin(a) * 14 }, 5, colors[i][0], colors[i][1])
    }
    burst(paint, c.target, phase(progress, 0.6, 0.95), '#f08030', '#f8f8a0', 9, 30)
  },
  shake: shakeTarget(0.6, 0.9, 3),
}

/** Carga Dragón: un aura de dragón rodea al usuario y embiste con fuerza. */
const dragonrush: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const aura = phase(progress, 0, 0.35)
    if (aura > 0 && aura < 1) for (let i = 0; i < 3; i += 1) ring(paint, c.user, 14 + i * 6, i % 2 ? '#a890f8' : '#7038f8', 3, 12, progress * 12 + i)
    speedLines(paint, c, phase(progress, 0.3, 0.55), 5, '#a890f8')
    bodyHit(13, 10, '#7038f8', '#d8c8f8', true).draw(paint, phase(progress, 0.5, 1), c)
  },
  shake: shakeScreen(0.55, 0.85, 3),
}

/** Fisura: el suelo se abre bajo el objetivo y tiembla toda la pantalla. */
const fissure: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const open = phase(progress, 0.1, 0.6)
    if (open > 0) crack(paint, { x: c.target.x, y: c.target.y + 30 }, progress > 0.85 ? 1 - phase(progress, 0.85, 1) : open, '#a08048')
    const seeds = seedsFor(c, 20)
    for (let i = 0; i < 10; i += 1) { const t = (progress * 2 + seeds[i]) % 1; paint.dot(c.target.x - 30 + seeds[i + 10] * 60, c.target.y + 30 - t * 34, 3, i % 2 ? '#c8b080' : '#a08048') }
  },
  shake: shakeScreen(0.05, 0.9, 4),
}

/** Velo Aurora: cortinas de aurora ondulan delante del usuario. */
const auroraveil: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const show = phase(progress, 0, 0.4)
    const fade = phase(progress, 0.85, 1)
    if (fade >= 1) return
    const colors = ['#78f0c8', '#88b8f8', '#d898f0', '#f8f0a8']
    for (let band = 0; band < 4; band += 1) {
      for (let x = -36; x <= 36; x += 3) {
        const y = c.user.y - 40 + band * 8 + Math.sin(x * 0.12 + progress * 10 + band) * 4
        if ((x + 36) / 72 <= show) paint.dot(c.user.x + x, y, 3, colors[band])
      }
    }
  },
}

/** Pataleta: el usuario patalea con rabia y levanta polvo. */
const stompingtantrum: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = phase(progress, i * 0.22, i * 0.22 + 0.3)
      if (t <= 0 || t >= 1) continue
      const at = { x: c.target.x - 16 + i * 16, y: c.target.y - 30 + t * 44 }
      boot(paint, at, 3, '#a07848', '#e0c090')
      if (t > 0.7) burst(paint, { x: at.x, y: c.target.y + 18 }, (t - 0.7) / 0.3, '#c8b080', '#e8d8b0', 6, 16)
    }
    if (progress < 0.3) torment.draw(paint, progress * 3, { ...c, target: c.user })
  },
  shake: shakeScreen(0.15, 0.85, 3),
}

/** Acua Aro: anillos de agua giran alrededor del usuario. */
const aquaring: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const y = c.user.y + 14 - i * 14 + Math.sin(progress * 8 + i) * 2
      ring({ dot: (x, yy, size, color) => paint.dot(x, y + (yy - y) * 0.35, size, color) }, { x: c.user.x, y }, 22 - i * 3, i % 2 ? '#98c8f8' : '#4878e8', 3, 14, progress * 10 + i)
    }
    if (progress > 0.5) for (let k = 0; k < 4; k += 1) paint.dot(c.user.x - 12 + k * 8, c.user.y - 20 - ((progress * 3 + k * 0.3) % 1) * 20, 2, '#f8f8f8')
  },
}

/** Carga Tóxica: un chorro de veneno que salpica al objetivo. */
const venoshock: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    beam(paint, c.user, c.target, phase(progress, 0, 0.45), '#9040a0', '#d0a0e0', 4, 3)
    const seeds = seedsFor(c, 14)
    shards(paint, c.target, phase(progress, 0.45, 0.95), seeds, '#b060c8', 28)
    if (inPhase(progress, 0.45, 0.85)) for (let i = 0; i < 4; i += 1) orb(paint, { x: c.target.x - 15 + i * 10, y: c.target.y + 10 + Math.sin(progress * 20 + i) * 3 }, 4, '#783888', '#c890d8')
  },
  shake: shakeTarget(0.45, 0.8, 3),
}

// Tanda 12.

/** Más Psique: ondas rosas copian los cambios del objetivo y vuelven al usuario. */
const psychup: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const there = phase(progress, 0, 0.4)
    if (there > 0 && there < 1) ring(paint, c.target, 30 - there * 20, '#f878a8', 3, 14, progress * 8)
    const back = phase(progress, 0.35, 0.75)
    if (back > 0 && back < 1) for (let i = 0; i < 3; i += 1) ring(paint, along({ ...c, user: c.target, target: c.user }, clamp01(back - i * 0.1), 14), 6, '#f8a8c8', 2, 8)
    if (progress > 0.7) ring(paint, c.user, 10 + (progress - 0.7) * 60, '#f878a8', 2, 14)
  },
}

/** Caída Libre: el usuario se lleva al objetivo hacia arriba y lo deja caer contra el suelo. */
const skydrop: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const rise = phase(progress, 0, 0.4)
    if (rise > 0 && rise < 1) for (let k = 0; k < 4; k += 1) paint.dot(c.target.x - 12 + k * 8, c.target.y - 10 - rise * 60 + (k % 2) * 6, 3, '#f8f8f8')
    const fall = phase(progress, 0.45, 0.7)
    if (fall > 0 && fall < 1) for (let k = 0; k < 5; k += 1) paint.dot(c.target.x - 16 + k * 8, lerp(0, c.target.y - 10, fall) - k * 3, 3, k % 2 ? '#a8c8f8' : '#f8f8f8')
    bodyHit(12, 10, '#c8b898', '#f8f8f8', true).draw(paint, phase(progress, 0.65, 1), c)
  },
  shake: shakeScreen(0.68, 0.95, 4),
}

/** Premonición: orbes rosas suben del usuario y se pierden en el cielo. */
const futuresight: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    for (let i = 0; i < 4; i += 1) {
      const t = phase(progress, i * 0.12, i * 0.12 + 0.55)
      if (t > 0 && t < 1) {
        const at = { x: c.user.x - 15 + i * 10 + Math.sin(t * 8 + i) * 6, y: c.user.y - 10 - t * 80 }
        orb(paint, at, 4, '#f878a8', '#f8d8e8')
        ring(paint, at, 7, '#f8a8c8', 1, 8, progress * 6)
      }
    }
  },
}

/** Espada Santa: una espada de luz baja en vertical sobre el objetivo. */
const sacredsword: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.4)
    if (t > 0 && t < 1) {
      for (let k = 0; k < 12; k += 1) paint.dot(c.target.x - 1, c.target.y - 48 + t * 30 + k * 3, 3, k < 3 ? '#a07838' : '#f8f0c8')
      for (let k = -3; k <= 3; k += 1) paint.dot(c.target.x - 1 + k * 3, c.target.y - 40 + t * 30, 3, '#d8b040')
    }
    burst(paint, c.target, phase(progress, 0.35, 0.8), '#f8d850', '#f8f8f8', 8, 28)
  },
  shake: shakeTarget(0.35, 0.7, 3),
}

/** Levitón: arcos magnéticos bajo el usuario, que flota. */
const magnetrise: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    for (let i = 0; i < 3; i += 1) {
      const t = (progress * 2 + i / 3) % 1
      const y = c.user.y + 30 - t * 18
      for (let k = -4; k <= 4; k += 1) paint.dot(c.user.x + k * 5, y + Math.abs(k) * k * 0.15, 2, i % 2 ? '#f8d030' : '#a8a8c8')
    }
    if (inPhase(progress, 0.2, 0.9)) sparks(paint, { x: c.user.x, y: c.user.y + 24 }, phase(progress, 0.2, 0.9), 4)
  },
  shake: (progress) => (progress < 0.9 ? { who: 'user', dx: 0, dy: -Math.round(Math.sin(progress * Math.PI) * 4) } : null),
}

/** Esfuerzo: el usuario, sudando, se lanza con lo último que le queda. */
const endeavor: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    if (progress < 0.4) for (let i = 0; i < 3; i += 1) { const t = (progress * 3 + i * 0.3) % 1; paint.dot(c.user.x + 14 + i * 4, c.user.y - 26 + t * 14, 2, '#88c8f8'); paint.dot(c.user.x + 14 + i * 4, c.user.y - 28 + t * 14, 2, '#f8f8f8') }
    speedLines(paint, c, phase(progress, 0.3, 0.55), 3, '#f8f8f8')
    bodyHit(10, 8, '#f8f8f8', '#ffffff').draw(paint, phase(progress, 0.5, 1), c)
  },
  shake: shakeTarget(0.55, 0.85, 3),
}

/** Beso Drenaje: un corazón al objetivo y su energía vuelve al usuario en orbes rosas. */
const drainingkiss: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const t = phase(progress, 0, 0.45)
    if (t > 0 && t < 1) heart(paint, along(c, t, 12), '#f878a8')
    if (inPhase(progress, 0.4, 0.55)) ring(paint, c.target, 12, '#f8a8c8', 2, 10)
    drainBack(paint, c, phase(progress, 0.5, 0.98), '#f878a8', '#f8d8e8')
  },
}

/** Danza Pluma: plumas caen meciéndose sobre el objetivo. */
const featherdance: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 12)
    for (let i = 0; i < 6; i += 1) {
      const t = phase(progress, seeds[i] * 0.3, seeds[i] * 0.3 + 0.7)
      if (t <= 0 || t >= 1) continue
      feather(paint, { x: c.target.x - 24 + seeds[i + 6] * 48 + Math.sin(t * 9 + i) * 8, y: c.target.y - 50 + t * 70 }, Math.sin(t * 9 + i) > 0 ? 1 : -1, '#d8d8d0')
    }
  },
}

/** Alarido: un aullido de ondas oscuras sacude al objetivo. */
const snarl: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    soundWaves(paint, c, progress, '#705848', '#c8a8a0', true)
    if (progress < 0.4) torment.draw(paint, progress * 2, { ...c, target: c.user })
  },
  shake: (progress) => (inPhase(progress, 0.35, 0.95) ? { who: 'target', dx: Math.round(Math.sin(progress * 70) * 2), dy: 0 } : null),
}

/** Golpe: el usuario arremete sin control con golpes por todas partes. */
const thrash = flurry(4, (paint, at, t) => { burst(paint, at, t, '#e8a868', '#f8f8f8', 6, 14); if (t < 0.4) orb(paint, at, 4, '#f8f8f8', '#ffffff') }, 850)

/** Puntapié: una patada barre los pies del objetivo y levanta polvo. */
const lowsweep: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    const t = phase(progress, 0.05, 0.45)
    if (t > 0 && t < 1) boot(paint, { x: c.target.x + 30 - t * 60, y: c.target.y + 20 }, 3, '#c88858', '#f8d8b0')
    burst(paint, { x: c.target.x, y: c.target.y + 20 }, phase(progress, 0.3, 0.75), '#c8b080', '#f8f0d0', 6, 20)
    if (progress > 0.5) arrow(paint, { x: c.target.x + 20, y: c.target.y - 14 + phase(progress, 0.5, 1) * 24 }, false, '#6890f0')
  },
  shake: shakeTarget(0.3, 0.65, 3),
}

/** Vasta Guardia: una muralla ancha protege a todo el lado del usuario. */
const wideguard: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const build = phase(progress, 0, 0.45)
    if (progress > 0.9) return
    const dir = c.target.x > c.user.x ? 1 : -1
    // Un arco ancho de ladrillos delante del usuario, que crece de abajo arriba.
    for (let row = 0; row < Math.round(5 * build); row += 1) {
      for (let col = -4; col <= 4; col += 1) {
        const angle = col * 0.3
        const at = { x: c.user.x + dir * Math.cos(angle) * 34, y: c.user.y + Math.sin(angle) * 34 + 10 - row * 7 }
        paint.dot(at.x, at.y, 4, (row + col) % 2 ? '#c8a878' : '#a08048')
      }
    }
    if (build >= 1) ring(paint, c.user, 30, '#f8e8b0', 2, 16, progress * 6)
  },
}

/** Excavar: tierra salta bajo el usuario al hundirse y luego bajo el objetivo. */
const dig: Effect = {
  duration: 900,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 16)
    const down = phase(progress, 0, 0.4)
    if (down > 0 && down < 1) shards(paint, { x: c.user.x, y: c.user.y + 24 }, down, seeds, '#a08048', 30)
    const up = phase(progress, 0.5, 0.95)
    if (up > 0) crack(paint, { x: c.target.x, y: c.target.y + 28 }, up, '#a08048')
    bodyHit(10, 8, '#a08048', '#e0c890').draw(paint, phase(progress, 0.55, 1), c)
  },
  shake: shakeTarget(0.55, 0.85, 3),
}

/** Escaramuza: un tajo rápido nada más entrar, con un destello. */
const firstimpression: Effect = {
  duration: 650,
  draw(paint, progress, c) {
    if (progress < 0.2) ring(paint, c.target, 30 - progress * 100, '#f8f8f8', 2, 12)
    for (let k = 0; k < 3; k += 1) {
      const t = phase(progress, 0.1 + k * 0.05, 0.4 + k * 0.05)
      for (let s = 0; s < 8 * t; s += 1) paint.dot(c.target.x - 14 + k * 6 + s * 3, c.target.y - 18 + s * 4, 3, k === 1 ? '#f8f8f8' : '#a8b820')
    }
    burst(paint, c.target, phase(progress, 0.4, 0.85), '#a8b820', '#f8f8f8', 8, 26)
  },
  shake: shakeTarget(0.3, 0.7, 3),
}

/** Vaho Gélido: un aliento helado y un destello de golpe crítico. */
const frostbreath: Effect = {
  duration: 850,
  draw(paint, progress, c) {
    const seeds = seedsFor(c, 30)
    for (let i = 0; i < 15; i += 1) {
      const t = phase(progress, seeds[i] * 0.3, seeds[i] * 0.3 + 0.5)
      if (t <= 0 || t >= 1) continue
      const at = along(c, t)
      paint.dot(at.x + (seeds[i + 15] - 0.5) * 20 * t, at.y + (seeds[i + 15] - 0.5) * 16 * t, 3, i % 3 ? '#e8f8f8' : '#98d8f0')
    }
    if (inPhase(progress, 0.6, 0.8)) star(paint, c.target, 14, '#f8f8f8')
    shards(paint, c.target, phase(progress, 0.6, 1), seeds.slice(0, 12), '#a8e0f8', 22)
  },
  shake: shakeTarget(0.6, 0.85, 3),
}

/** Aguante: el usuario se aferra y se rodea de un brillo rojo. */
const endure: Effect = {
  duration: 750,
  draw(paint, progress, c) {
    const pulse = Math.sin(progress * Math.PI * 3)
    ring(paint, c.user, 20 + pulse * 4, Math.floor(progress * 10) % 2 ? '#f85838' : '#f8b878', 3, 16, progress * 4)
    if (progress > 0.3) for (let i = 0; i < 3; i += 1) paint.dot(c.user.x - 10 + i * 10, c.user.y - 24 - ((progress * 2 + i * 0.3) % 1) * 12, 3, '#f8f8f8')
  },
  shake: shakeUser(0.1, 0.7, 1),
}

/** Cuchilla Solar: la luz se concentra en el usuario y descarga un gran tajo dorado. */
const solarblade: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const gather = phase(progress, 0, 0.4)
    if (gather > 0 && gather < 1) for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; const r = 40 * (1 - gather); paint.dot(c.user.x + Math.cos(a) * r, c.user.y + Math.sin(a) * r, 3, '#f8f0a0') }
    const slash = phase(progress, 0.45, 0.75)
    if (slash > 0 && slash < 1) for (let s = 0; s < 14 * slash; s += 1) { paint.dot(c.target.x + 24 - s * 4, c.target.y - 26 + s * 4, 4, '#f8d850'); paint.dot(c.target.x + 27 - s * 4, c.target.y - 26 + s * 4, 2, '#f8f8f8') }
    burst(paint, c.target, phase(progress, 0.7, 1), '#f8d850', '#f8f8d8', 10, 30)
  },
  shake: shakeTarget(0.65, 0.95, 3),
}

/** Colmillo Rayo: unas fauces muerden y sueltan chispas. */
const thunderfang: Effect = {
  duration: 700,
  draw(paint, progress, c) {
    if (progress < 0.55) jaws(paint, c.target, phase(progress, 0.1, 0.45), 3, '#f8f8f8')
    sparks(paint, c.target, phase(progress, 0.45, 0.95), 7)
  },
  shake: shakeTarget(0.4, 0.75),
}

/** Chirrido: ondas chirriantes en zigzag que hacen temblar al objetivo. */
const screech: Effect = {
  duration: 800,
  draw(paint, progress, c) {
    soundWaves(paint, c, progress, '#f8f8f8', '#c8c8f8', true)
    if (progress > 0.6) for (let i = 0; i < 2; i += 1) arrow(paint, { x: c.target.x - 8 + i * 16, y: c.target.y - 14 + phase(progress, 0.6, 1) * 26 }, false, '#6890f0')
  },
  shake: (progress) => (inPhase(progress, 0.3, 0.9) ? { who: 'target', dx: Math.round(Math.sin(progress * 90) * 2), dy: 0 } : null),
}

/** Legado: el usuario se apaga en anillos oscuros y al objetivo le bajan dos características. */
const memento: Effect = {
  duration: 950,
  draw(paint, progress, c) {
    const fade = phase(progress, 0, 0.5)
    if (fade > 0 && fade < 1) for (let i = 0; i < 3; i += 1) ring(paint, c.user, 8 + fade * 24 + i * 5, i % 2 ? '#585068' : '#302838', 2, 14, i)
    const t = phase(progress, 0.35, 0.65)
    if (t > 0 && t < 1) orb(paint, along(c, t, 20), 5, '#403848', '#888098')
    if (progress > 0.6) for (let i = 0; i < 3; i += 1) arrow(paint, { x: c.target.x - 14 + i * 14, y: c.target.y - 16 + phase(progress, 0.6, 1) * 28 }, false, '#6890f0')
  },
}

export const CUSTOM_EFFECTS: Record<string, Effect> = {
  // Tandas 10 a 12 (Jose, 10/12/2026): los 60 movimientos del Árbol sin animación propia más usados.
  knockoff,
  defog,
  payback,
  dazzlinggleam,
  moonblast,
  playrough,
  liquidation,
  sludgewave,
  gigaimpact,
  destinybond,
  mirrorcoat,
  gunkshot,
  round,
  freezedry,
  fling,
  hypervoice,
  detect,
  meteormash,
  heavyslam,
  partingshot,
  leechlife,
  hex,
  aurasphere,
  metalburst,
  stickyweb,
  crosspoison,
  multiattack,
  charm,
  hornleech,
  healingwish,
  toxicspikes,
  feint,
  ingrain,
  triattack,
  dragonrush,
  fissure,
  auroraveil,
  stompingtantrum,
  aquaring,
  venoshock,
  psychup,
  skydrop,
  futuresight,
  sacredsword,
  magnetrise,
  endeavor,
  drainingkiss,
  featherdance,
  snarl,
  thrash,
  lowsweep,
  wideguard,
  dig,
  firstimpression,
  frostbreath,
  endure,
  solarblade,
  thunderfang,
  screech,
  memento,
  // Tanda 9 (Jose, 13/11/2026): los de los rivales de la campaña de Hoenn.
  tackle,
  headbutt,
  bodyslam,
  takedown,
  strength,
  steelwing,
  spark,
  furyattack,
  armthrust,
  crabhammer,
  karatechop,
  vitalthrow,
  seismictoss,
  counter,
  reversal,
  flail,
  shadowpunch,
  needlearm,
  feintattack,
  slash: slashMove,
  rollout,
  iceball,
  rockthrow,
  rocktomb,
  magnitude,
  selfdestruct,
  watergun,
  waterpulse,
  waterspout,
  aurorabeam,
  psybeam,
  extrasensory,
  nightshade,
  dragonbreath,
  smog,
  sonicboom,
  shockwave,
  hyperbeam,
  harden,
  defensecurl,
  amnesia,
  bellydrum,
  howl,
  safeguard,
  grudge,
  leer,
  sandattack,
  smokescreen,
  cottonspore,
  supersonic,
  swagger,
  sweetkiss,
  teeterdance,
  attract,
  torment,
  block,
  mirrormove,
  icefang,
  powergem,
  quiverdance,
  dragontail,
  facade,
  machpunch,
  cottonguard,
  dreameater,
  firefang,
  agility,
  superfang,
  spore,
  whirlwind,
  confuseray,
  chargebeam,
  drillrun,
  shadowclaw,
  cosmicpower,
  highjumpkick,
  psychocut,
  weatherball,
  ancientpower,
  avalanche,
  flamecharge,
  iciclecrash,
  slackoff,
  petaldance,
  roar,
  shadowsneak,
  glare,
  perishsong,
  stockpile,
  irondefense,
  moonlight,
  foulplay,
  bulletseed,
  honeclaws,
  sheercold,
  crosschop,
  coil,
  hurricane,
  rapidspin,
  discharge,
  synthesis,
  solarbeam,
  powerwhip,
  flareblitz,
  wish,
  seedbomb,
  bulletpunch,
  dragonclaw,
  headsmash,
  healbell,
  rockpolish,
  focuspunch,
  aerialace,
  doubleteam,
  energyball,
  icywind,
  woodhammer,
  rockblast,
  ironhead,
  fakeout,
  sludgebomb,
  leechseed,
  overheat,
  dracometeor,
  leafstorm,
  dragonpulse,
  doubleedge,
  explosion,
  batonpass,
  iceshard,
  flashcannon,
  leafblade,
  sleeptalk,
  poisonjab,
  quickattack,
  extremespeed,
  bulldoze,
  sunnyday,
  sandstorm,
  hail,
  dragondance,
  firepunch,
  aquatail,
  yawn,
  lightscreen,
  reflect,
  bugbuzz,
  nastyplot,
  shellsmash,
  lowkick,
  brickbreak,
  aquajet,
  encore,
  thunderpunch,
  heatwave,
  trick,
  hammerarm,
  pursuit,
  darkpulse,
  tailwind,
  earthquake,
  stoneedge,
  psychic,
  focusblast,
  rockslide,
  icebeam,
  thunderbolt,
  swordsdance,
  shadowball,
  hiddenpower,
  stealthrock,
  uturn,
  fireblast,
  substitute,
  hydropump,
  suckerpunch,
  toxic,
  superpower,
  protect,
  icepunch,
  outrage,
  crunch,
  closecombat,
  earthpower,
  blizzard,
  roost,
  scald,
  calmmind,
  gigadrain,
  return: returnFx,
  xscissor,
  bulkup,
  signalbeam,
  willowisp,
  megahorn,
  wildcharge,
  acrobatics,
  thunderwave,
  airslash,
  waterfall,
  curse,
  taunt,
  surf,
  psyshock,
  painsplit,
  grassknot,
  voltswitch,
  flamethrower,
  raindance,
  bravebird,
  sleeppowder,
  rest,
  hypnosis,
  spikes,
  trickroom,
  drainpunch,
  nightslash,
  recover,
  gyroball,
  thunder,
  zenheadbutt,
}

/**
 * Efecto de un movimiento: el propio si lo tiene (Poder Oculto de cualquier tipo usa el suyo); si no, los especiales según su tipo y el
 * resto según su clase.
 */
export function effectFor(moveId: string, kind: FxKind, type?: string): Effect {
  const gimmick = GIMMICK_EFFECTS[moveId] ?? Z_EFFECTS[moveId]
  if (gimmick) return gimmick
  const condition = CONDITION_EFFECTS[moveId]
  if (condition) return condition
  const custom = CUSTOM_EFFECTS[moveId.startsWith('hiddenpower') ? 'hiddenpower' : moveId]
  if (custom) return custom
  if (kind === 'shot' && type && SPECIAL_BY_TYPE[type]) return SPECIAL_BY_TYPE[type]
  return GENERIC_EFFECTS[kind]
}

/** Movimientos que se animan sobre el propio usuario (el «objetivo» es él mismo). */
export const SELF_KINDS: ReadonlySet<FxKind> = new Set(['boost', 'heal', 'protect', 'substitute', 'screen', 'self'])
