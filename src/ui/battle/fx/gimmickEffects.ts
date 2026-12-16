import type { Effect, FxContext, Painter, Point } from './effects'
import { fxColorsFor } from './fxColors'
import { MEGA_FX_ID, MEGA_FX_MS, Z_MOVE_FX_MS, Z_MOVE_TYPES, Z_POWER_FX_ID, Z_POWER_FX_MS } from './gimmickFx'

const TAU = Math.PI * 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const along = (a: Point, b: Point, t: number): Point => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) })

/** Pinta en píxeles enteros; lo que cae fuera del lienzo lo descarta `bounded`. */
function pixel(p: Painter, x: number, y: number, size: number, color: string) {
  p.dot(Math.round(x), Math.round(y), size, color)
}

/**
 * Recorta al lienzo (256 × 192 en el PWT, 400 × 240 en el Árbol): permite rayos largos sin pintar fuera. Con 256 × 192 fijos, los Z se
 * cortaban en el Árbol (Jose, 15/12/2026).
 */
const bounded = (p: Painter, c: FxContext): Painter => ({
  dot: (x, y, size, color) => {
    if (x >= 0 && x + size <= c.width && y >= 0 && y + size <= c.height) p.dot(x, y, size, color)
  },
})
function line(p: Painter, a: Point, b: Point, color: string, size = 3) {
  const steps = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / size))
  for (let i = 0; i <= steps; i++) {
    const at = along(a, b, i / steps)
    pixel(p, at.x, at.y, size, color)
  }
}
function ring(p: Painter, at: Point, radius: number, color: string, offset = 0, squash = 1) {
  for (let i = 0; i < 80; i++) {
    const angle = i / 80 * TAU + offset
    pixel(p, at.x + Math.cos(angle) * radius, at.y + Math.sin(angle) * radius * squash, 3, color)
  }
}
function disk(p: Painter, at: Point, radius: number, color: string) {
  for (let y = -radius; y <= radius; y += 3) {
    for (let x = -radius; x <= radius; x += 3) {
      if (x * x + y * y <= radius * radius) pixel(p, at.x + x, at.y + y, 3, color)
    }
  }
}
function rays(p: Painter, at: Point, t: number, color: string, count = 16, radius = 85) {
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU
    line(p, { x: at.x + Math.cos(a) * t * radius, y: at.y + Math.sin(a) * t * radius },
      { x: at.x + Math.cos(a) * (t * radius + 12), y: at.y + Math.sin(a) * (t * radius + 12) }, color, 2)
  }
}

const rainbow = ['#f888b8', '#b898f8', '#80e8f8', '#b0f090', '#f8d050']
const mega: Effect = {
  duration: MEGA_FX_MS,
  draw(screen, t, c) {
    const { user } = c
    const p = bounded(screen, c)
    if (t <= 0 || t >= 1) return
    if (t < 0.68) {
      const radius = 12 + Math.min(1, t / 0.3) * 27
      // La esfera opaca oculta el sprite base; las bandas y la doble hélice conservan el símbolo de megaevolución.
      disk(p, user, radius, '#e8e8f8')
      rainbow.forEach((color, i) => ring(p, user, radius - i * 3, color, t * TAU + i, 0.8))
      for (let y = -19; y <= 19; y++) {
        const x = Math.sin(y / 9 + t * 5) * 11
        pixel(p, user.x + x, user.y + y, 3, '#7058c0')
        pixel(p, user.x - x, user.y + y, 3, '#f888b8')
        if (y % 7 === 0) line(p, { x: user.x - x, y: user.y + y }, { x: user.x + x, y: user.y + y }, '#ffffff', 2)
      }
      rays(p, user, (t * 3) % 1, rainbow[Math.floor(t * 7) % rainbow.length], 12, 55)
    } else {
      const release = (t - 0.68) / 0.32
      disk(p, user, Math.max(0, 43 * (1 - release * 2)), '#ffffff')
      rainbow.forEach((color, i) => rays(p, user, release, color, 10 + i, 55 + i * 8))
    }
  },
}
const zpower: Effect = {
  duration: Z_POWER_FX_MS,
  draw(screen, t, c) {
    const p = bounded(screen, c)
    if (t <= 0 || t >= 1) return
    const colors = fxColorsFor('Electric')
    ring(p, c.user, 12 + Math.sin(t * Math.PI) * 25, colors.color, t * TAU, 1.25)
    if (t > 0.35 && t < 0.53) disk(p, c.user, 26, '#ffffff')
    for (let i = 0; i < 36; i++) {
      const x = c.user.x + (c.random() - 0.5) * 65
      const travel = (t + c.random()) % 1
      pixel(p, x, c.user.y + 32 - travel * 95, 2 + i % 3, i % 2 ? colors.light : colors.color)
    }
    // Emblema Z en el centro del aura, sin depender de la fuente del juego.
    const { x, y } = c.user
    line(p, { x: x - 11, y: y - 12 }, { x: x + 11, y: y - 12 }, colors.light)
    line(p, { x: x + 11, y: y - 12 }, { x: x - 11, y: y + 12 }, '#ffffff')
    line(p, { x: x - 11, y: y + 12 }, { x: x + 11, y: y + 12 }, colors.light)
  },
}

/** Cada ataque tiene su geometría; carga, impacto y paleta se comparten para evitar 21 copias de la secuencia. */
function strike(id: string, p: Painter, t: number, c: FxContext) {
  const { user: u, target: v, color, light, dark } = c
  const at = along(u, v, t)
  const spiral = (radius: number, turns: number, center = v) => {
    for (let i = 0; i < 160; i++) {
      const a = i / 160 * TAU * turns + t * TAU
      const r = radius * i / 160
      pixel(p, center.x + Math.cos(a) * r, center.y + Math.sin(a) * r * 0.7, 3, i % 3 ? color : light)
    }
  }
  switch (id) {
    case 'breakneckblitz':
      for (let i = 0; i < 12; i++) line(p, { x: at.x - 70, y: at.y - 25 + i * 5 }, { x: at.x + 15, y: at.y - 25 + i * 5 }, i % 3 ? color : light)
      disk(p, at, 18, light)
      break
    case 'infernooverdrive':
      disk(p, at, 12 + t * 25, dark)
      for (let i = 0; i < 70; i++) {
        const a = c.random() * TAU
        const r = c.random() * (18 + t * 30)
        pixel(p, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r - (t * 40 + i) % 28, 5, i % 3 ? color : light)
      }
      break
    case 'hydrovortex': spiral(12 + t * 60, 5); ring(p, v, 12 + t * 60, light, t * TAU, 0.7); break
    case 'bloomdoom':
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * TAU
        const flower = { x: v.x + Math.cos(a) * (15 + t * 55), y: v.y + Math.sin(a) * (15 + t * 40) }
        line(p, { x: flower.x, y: flower.y + 15 }, flower, dark, 2)
        for (let petal = 0; petal < 5; petal++) disk(p, { x: flower.x + Math.cos(petal / 5 * TAU) * 5, y: flower.y + Math.sin(petal / 5 * TAU) * 5 }, 4, petal % 2 ? light : color)
      }
      break
    case 'gigavolthavoc':
      for (let i = 0; i < 8; i++) {
        let prev = { x: v.x - 55 + i * 16, y: 0 }
        for (let j = 1; j < 9; j++) {
          const next = { x: prev.x + Math.sin(j * 9 + i + t * 18) * 18, y: j * 22 }
          line(p, prev, next, i % 2 ? light : color, 3); prev = next
        }
      }
      break
    case 'subzeroslammer':
      for (let i = 0; i < 12; i++) {
        const x = v.x - 45 + i * 8
        const top = { x, y: v.y + 45 - (30 + i % 4 * 15) * t }
        line(p, { x: x - 5, y: v.y + 45 }, top, color, 5)
        line(p, top, { x: x + 5, y: v.y + 45 }, light, 3)
      }
      break
    case 'alloutpummeling':
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * TAU
        const fist = { x: v.x + Math.cos(a) * 65 * (1 - t), y: v.y + Math.sin(a) * 55 * (1 - t) }
        line(p, along(v, fist, 1.5), fist, dark, 5); disk(p, fist, 9, color)
        for (let knuckle = 0; knuckle < 4; knuckle++) pixel(p, fist.x - 8 + knuckle * 5, fist.y - 8, 4, light)
      }
      break
    case 'aciddownpour':
      for (let i = 0; i < 70; i++) {
        const x = v.x + (c.random() - 0.5) * 120
        const y = ((t * 150 + c.random() * c.height) % c.height)
        line(p, { x, y }, { x: x - 5, y: y + 12 }, i % 4 ? color : light)
      }
      ring(p, v, 15 + t * 55, dark, 0, 0.3)
      break
    case 'tectonicrage':
      for (let i = 0; i < 9; i++) {
        const base = { x: 16 + i * 28, y: 150 }
        const peak = { x: base.x + 14, y: 150 - (30 + i % 3 * 22) * t }
        line(p, base, peak, dark, 6); line(p, peak, { x: base.x + 26, y: 150 }, light, 4)
      }
      line(p, u, v, color, 6)
      break
    case 'supersonicskystrike':
      for (let i = 0; i < 8; i++) ring(p, at, 10 + i * 8, i % 2 ? color : light, t, 0.25)
      line(p, { x: at.x - 30, y: at.y - 35 }, at, light, 5)
      line(p, { x: at.x + 30, y: at.y - 35 }, at, light, 5)
      break
    case 'shatteredpsyche':
      for (let i = 0; i < 5; i++) ring(p, v, 15 + i * 11, i % 2 ? light : color, t * TAU, Math.cos(t * TAU + i) * 0.7)
      rays(p, v, t, light, 24)
      break
    case 'savagespinout':
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU
        line(p, u, { x: v.x + Math.cos(a) * 35, y: v.y + Math.sin(a) * 35 }, light, 2)
      }
      for (let i = 0; i < 5; i++) ring(p, v, 8 + i * 7, color, t * TAU)
      break
    case 'continentalcrush': {
      const rock = { x: v.x, y: mix(-40, v.y, t) }
      disk(p, rock, 38, dark); disk(p, { x: rock.x - 7, y: rock.y - 6 }, 25, color)
      line(p, { x: rock.x - 25, y: rock.y - 14 }, { x: rock.x + 6, y: rock.y - 26 }, light, 4)
      break
    }
    case 'neverendingnightmare':
      for (let i = 0; i < 7; i++) {
        const ghost = { x: v.x + Math.sin(i * 2 + t * 5) * 55 * (1 - t), y: v.y + Math.cos(i * 2 + t * 5) * 50 }
        disk(p, ghost, 14, dark); pixel(p, ghost.x - 7, ghost.y - 3, 4, light); pixel(p, ghost.x + 4, ghost.y - 3, 4, light)
        line(p, ghost, v, color, 2)
      }
      break
    case 'devastatingdrake':
      for (let i = 0; i < 70; i++) {
        const f = i / 70
        const body = along(u, at, f)
        disk(p, { x: body.x, y: body.y + Math.sin(f * 12 - t * 8) * 20 }, 3 + f * 8, i % 3 ? color : light)
      }
      line(p, { x: at.x - 12, y: at.y - 10 }, { x: at.x - 20, y: at.y - 30 }, light, 4)
      line(p, { x: at.x + 12, y: at.y - 10 }, { x: at.x + 20, y: at.y - 30 }, light, 4)
      break
    case 'blackholeeclipse':
      spiral(65 * (1 - t) + 10, 4); disk(p, v, 12 + t * 30, dark); ring(p, v, 15 + t * 30, light)
      break
    case 'corkscrewcrash':
      for (let i = 0; i < 16; i++) ring(p, along(u, at, i / 16), 3 + i * 1.2, i % 2 ? color : light, t * TAU, 0.45)
      line(p, u, at, dark, 5)
      break
    case 'twinkletackle':
      for (let i = 0; i < 18; i++) {
        const star = { x: v.x + Math.cos(i * 2.4 + t * 3) * (15 + t * 65), y: v.y + Math.sin(i * 2.4 + t * 3) * (15 + t * 55) }
        line(p, { x: star.x - 6, y: star.y }, { x: star.x + 6, y: star.y }, light, 2)
        line(p, { x: star.x, y: star.y - 6 }, { x: star.x, y: star.y + 6 }, i % 2 ? color : '#ffffff', 2)
      }
      break
    case 'sinisterarrowraid':
      for (let i = 0; i < 28; i++) {
        const from = { x: (i * 37) % c.width, y: -25 - i % 5 * 12 }
        const arrow = along(from, v, t)
        line(p, along(from, v, Math.max(0, t - 0.15)), arrow, color, 2)
        line(p, { x: arrow.x - 5, y: arrow.y - 7 }, arrow, light, 2)
        line(p, { x: arrow.x + 5, y: arrow.y - 7 }, arrow, light, 2)
      }
      break
    case 'splinteredstormshards':
      for (let i = 0; i < 32; i++) {
        const a = i / 32 * TAU + t * 3
        const r = 90 * (1 - t)
        const shard = { x: v.x + Math.cos(a) * r, y: v.y + Math.sin(a) * r }
        line(p, { x: shard.x - 6, y: shard.y + 9 }, { x: shard.x, y: shard.y - 9 }, light, 4)
        line(p, { x: shard.x, y: shard.y - 9 }, { x: shard.x + 6, y: shard.y + 9 }, color, 4)
      }
      break
    case 'clangoroussoulblaze':
      for (let i = 0; i < 9; i++) {
        ring(p, along(u, v, (t + i / 9) % 1), 10 + i * 6, i % 2 ? color : light, t * TAU, 0.75)
        const scale = { x: u.x + Math.cos(i / 9 * TAU + t * 5) * 40, y: u.y + Math.sin(i / 9 * TAU + t * 5) * 40 }
        line(p, { x: scale.x - 5, y: scale.y }, { x: scale.x, y: scale.y + 7 }, '#f8d050', 4)
        line(p, { x: scale.x, y: scale.y + 7 }, { x: scale.x + 5, y: scale.y }, light, 4)
      }
      break
  }
}

export const Z_EFFECTS: Readonly<Record<string, Effect>> = Object.fromEntries(Object.entries(Z_MOVE_TYPES).map(([id, type]) => [id, {
  duration: Z_MOVE_FX_MS,
  draw(screen: Painter, t: number, context: FxContext) {
    const p = bounded(screen, context)
    if (t <= 0 || t >= 1) return
    // El tipo se fija por ID: el dex de Gen 5 del combate actual aún no conoce todos los Z ni Hada.
    const c = { ...context, type, ...fxColorsFor(type) }
    if (t < 0.2) {
      ring(p, c.user, 40 * (1 - t / 0.2), c.light, t * TAU)
      rays(p, c.user, t / 0.2, c.color, 12, 35)
    } else if (t < 0.8) strike(id, p, (t - 0.2) / 0.6, c)
    else {
      const release = (t - 0.8) / 0.2
      if (release < 0.3) disk(p, c.target, 30 * (1 - release), c.light)
      ring(p, c.target, 15 + release * 85, c.color)
      rays(p, c.target, release, c.light, 24, 110)
    }
  },
  shake(t: number) {
    return t > 0.8 && t < 0.96 ? { who: 'screen' as const, dx: Math.sin(t * 90) > 0 ? 3 : -3, dy: 1 } : null
  },
}]))
export const GIMMICK_EFFECTS: Readonly<Record<string, Effect>> = { [MEGA_FX_ID]: mega, [Z_POWER_FX_ID]: zpower }
