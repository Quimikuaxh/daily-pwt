import hoenn from '../../../../data/nuzlocke/hoenn-emerald.json'
import arbolPool from '../../../../data/arbol/player-sets.json'
import arbolTrainers from '../../../../data/arbol/trainers.json'
import { describe, expect, it } from 'vitest'
import moveFxKinds from '../../../generated/move-fx.json'
import { Prng } from '../../../core/prng'
import { CONDITION_EFFECTS, CUSTOM_EFFECTS, effectFor, GENERIC_EFFECTS, SPECIAL_BY_TYPE, type Effect, type FxKind } from './effects'
import { fxColorsFor } from './fxColors'

// UT-69 · Animaciones de movimientos (DEC-53).
const TEXT_PAUSE_MS = 1100
const TYPES = ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy']
const all: [string, Effect][] = [
  ...Object.entries(GENERIC_EFFECTS),
  ...Object.entries(SPECIAL_BY_TYPE).map(([type, effect]): [string, Effect] => [`especial ${type}`, effect]),
  ...Object.entries(CUSTOM_EFFECTS),
  ...Object.entries(CONDITION_EFFECTS),
]

function drawn(effect: Effect, progress: number, seed = 'x') {
  const dots: { x: number; y: number; size: number }[] = []
  const prng = new Prng(seed)
  effect.draw({ dot: (x, y, size) => dots.push({ x, y, size }) }, progress, {
    user: { x: 62, y: 110 },
    target: { x: 186, y: 78 },
    type: 'Fire',
    ...fxColorsFor('Fire'),
    width: 256, height: 192, random: () => prng.next(),
  })
  return dots
}

describe('efectos de movimientos', () => {
  it.each(all)('%s: cabe en el tiempo del mensaje «X usó Y» y dibuja algo a lo largo del efecto', (_, effect) => {
    expect(effect.duration).toBeLessThanOrEqual(TEXT_PAUSE_MS)
    const frames = [0.1, 0.3, 0.5, 0.7, 0.9].map((progress) => drawn(effect, progress).length)
    expect(frames.some((count) => count > 0)).toBe(true)
  })

  it.each(all)('%s: coordenadas finitas, puntos de 1 a 7 px y casi todo dentro del lienzo', (_, effect) => {
    for (let progress = 0; progress <= 1; progress += 0.05) {
      const dots = drawn(effect, progress)
      for (const dot of dots) {
        expect(Number.isFinite(dot.x) && Number.isFinite(dot.y)).toBe(true)
        expect(dot.size).toBeGreaterThanOrEqual(1)
        expect(dot.size).toBeLessThanOrEqual(7)
      }
      const inside = dots.filter((dot) => dot.x >= -8 && dot.x <= 264 && dot.y >= -16 && dot.y <= 200)
      expect(inside.length).toBe(dots.length)
    }
  })

  it.each(all)('%s: con la misma semilla dibuja lo mismo en el mismo instante (no salta entre fotogramas)', (_, effect) => {
    expect(drawn(effect, 0.42, 'a')).toEqual(drawn(effect, 0.42, 'a'))
  })

  // UT-123 · Día Soleado (Jose, 30/10/2026): rayos de sol desde la esquina de arriba a la izquierda, no puntos que caen como fuego.
  it('Día Soleado pinta rayos de sol desde la esquina de arriba a la izquierda (no puntos que caen) y se apaga al terminar', () => {
    expect(effectFor('sunnyday', 'weather', 'Fire')).toBe(CUSTOM_EFFECTS.sunnyday)
    const middle = drawn(CUSTOM_EFFECTS.sunnyday, 0.5)
    expect(middle.length).toBeGreaterThan(100)
    // Todo dentro del cono que baja hacia la derecha desde el sol (abajo y a la derecha de su centro, con algo de margen por el disco).
    expect(middle.every((dot) => dot.x >= -12 && dot.y >= -12)).toBe(true)
    // Los haces cruzan la pantalla: llegan lejos del sol.
    expect(Math.max(...middle.map((dot) => Math.hypot(dot.x - 14, dot.y - 8)))).toBeGreaterThan(150)
    // Igual en dos instantes seguidos salvo el pulso: no hay partículas que caigan (la nube no se desplaza hacia abajo).
    const later = drawn(CUSTOM_EFFECTS.sunnyday, 0.55)
    const meanY = (dots: { y: number }[]) => dots.reduce((sum, dot) => sum + dot.y, 0) / dots.length
    expect(Math.abs(meanY(later) - meanY(middle))).toBeLessThan(15)
    expect(drawn(CUSTOM_EFFECTS.sunnyday, 1)).toEqual([])
  })

  it('los temblores son de pocos píxeles y se apagan al terminar', () => {
    for (const [name, effect] of all) {
      if (!effect.shake) continue
      for (let progress = 0; progress <= 1; progress += 0.02) {
        const shake = effect.shake(progress)
        if (shake) expect(Math.abs(shake.dx) + Math.abs(shake.dy), name).toBeLessThanOrEqual(6)
      }
      expect(effect.shake(1), name).toBeNull()
    }
  })

  // Cambio de requisito del 30/10/2026 (Jose): cuarta tanda con los cuatro climas propios (la lluvia ya lo era) y 20 movimientos más, y
  // de la quinta a la octava, los 20 siguientes por uso en cada una.
  // Cambio de requisito (Jose, 13/11/2026): tanda 9 con los 57 de los rivales de la campaña de Hoenn que faltaban.
  it('281 movimientos con animación propia (ocho tandas de 20, Maldición, tres climas, 57 de la campaña y 60 del Árbol); el resto usa la genérica de su clase (Poder Oculto de cualquier tipo, la suya)', () => {
    expect(Object.keys(CUSTOM_EFFECTS)).toHaveLength(281)
    for (const id of ['sunnyday', 'raindance', 'sandstorm', 'hail', 'trick', 'dragondance', 'lightscreen', 'reflect']) expect(effectFor(id, 'foe'), id).toBe(CUSTOM_EFFECTS[id])
    expect(effectFor('flamethrower', 'shot', 'Fire')).toBe(CUSTOM_EFFECTS.flamethrower)
    expect(effectFor('crunch', 'bite', 'Dark')).toBe(CUSTOM_EFFECTS.crunch)
    expect(effectFor('earthquake', 'hit')).toBe(CUSTOM_EFFECTS.earthquake)
    expect(effectFor('hiddenpowerfire', 'shot')).toBe(CUSTOM_EFFECTS.hiddenpower)
    expect(effectFor('tackle', 'hit')).toBe(CUSTOM_EFFECTS.tackle)
    expect(effectFor('megapunch', 'punch')).toBe(GENERIC_EFFECTS.punch)
    expect(effectFor('calmmind', 'boost')).not.toBe(GENERIC_EFFECTS.boost)
    expect(effectFor('growth', 'boost')).toBe(GENERIC_EFFECTS.boost)
    // Colmillo Rayo tiene animación propia desde la tanda 12 (Jose, 10/12/2026); de ejemplo de mordisco genérico, Mordisco.
    expect(effectFor('bite', 'bite', 'Dark')).toBe(GENERIC_EFFECTS.bite)
  })

  // UT-74 · Estados y bayas (decisiones de Jose del 23/10/2026).
  it('cada estado, la baya y las subidas y bajadas de características tienen su animación', () => {
    expect(Object.keys(CONDITION_EFFECTS).sort()).toEqual(['item:berry', 'stat:down', 'stat:up', 'status:brn', 'status:confusion', 'status:frz', 'status:par', 'status:psn', 'status:slp'])
    expect(effectFor('status:brn', 'foe')).toBe(CONDITION_EFFECTS['status:brn'])
    expect(effectFor('item:berry', 'foe')).toBe(CONDITION_EFFECTS['item:berry'])
  })

  it('Maldición sin ser Fantasma se dibuja sobre el propio usuario; siendo Fantasma, sobre el objetivo', () => {
    const at = (user: { x: number; y: number }, target: { x: number; y: number }) => {
      const dots: { x: number; y: number }[] = []
      const prng = new Prng('c')
      CUSTOM_EFFECTS.curse.draw({ dot: (x, y) => dots.push({ x, y }) }, 0.4, { user, target, type: 'Ghost', ...fxColorsFor('Ghost'), width: 256, height: 192, random: () => prng.next() })
      return dots
    }
    const user = { x: 62, y: 110 }
    const rival = { x: 186, y: 78 }
    expect(at(user, user).every((dot) => Math.abs(dot.x - user.x) < 40)).toBe(true)
    expect(at(user, rival).every((dot) => Math.abs(dot.x - rival.x) < 40)).toBe(true)
  })

  it('los ataques especiales sin animación propia usan la de su tipo (cada tipo, la suya; Lanzallamas no son bolas)', () => {
    expect(Object.keys(SPECIAL_BY_TYPE).sort()).toEqual([...TYPES].sort())
    expect(new Set(Object.values(SPECIAL_BY_TYPE)).size).toBe(TYPES.length)
    // Lanzallamas y Surf tienen animación propia desde la tercera tanda (23/10/2026), Onda Ígnea desde la cuarta y Sofoco desde la quinta
    // (30/10/2026): de ejemplo, Danza Llama y Agua Lodosa.
    expect(effectFor('fierydance', 'shot', 'Fire')).toBe(SPECIAL_BY_TYPE.Fire)
    expect(effectFor('muddywater', 'shot', 'Water')).toBe(SPECIAL_BY_TYPE.Water)
    expect(effectFor('icebeam', 'shot', 'Ice')).toBe(CUSTOM_EFFECTS.icebeam)
    expect(effectFor('fierydance', 'shot')).toBe(GENERIC_EFFECTS.shot)
  })

  it('move-fx.json: cada movimiento tiene una clase conocida y los de estado están bien clasificados', () => {
    const kinds = moveFxKinds as Record<string, FxKind>
    for (const kind of Object.values(kinds)) expect(Object.keys(GENERIC_EFFECTS)).toContain(kind)
    expect(kinds).toMatchObject({ earthquake: 'hit', icebeam: 'shot', swordsdance: 'boost', toxic: 'status', recover: 'heal', protect: 'protect', substitute: 'substitute', raindance: 'weather', stealthrock: 'hazard', reflect: 'screen' })
    // Físicos según cómo golpean: muerden, puñetazo, patada, corte; el resto, golpe.
    expect(kinds).toMatchObject({ crunch: 'bite', icepunch: 'punch', highjumpkick: 'kick', xscissor: 'slash', closecombat: 'hit', flamethrower: 'shot' })
  })

  // UT-213 (Jose, 13/11/2026): todo ataque de los rivales de la campaña tiene animación propia (y sirve igual en el diario).
  it('los movimientos de los rivales de la campaña de Hoenn tienen animación propia', () => {
    const rivalMoves = new Set((hoenn.encounters as { team: { moves: string[] }[] }[]).flatMap((encounter) => encounter.team.flatMap((member) => member.moves)))
    for (const move of rivalMoves) expect(CUSTOM_EFFECTS[move], move).toBeDefined()
  })

  // UT-273 (Jose, 10/12/2026): en el Árbol ningún movimiento se queda sin su animación genérica (los de 7.ª tampoco) y los 60 más usados sin
  // animación propia la tienen; Hada tiene su especial.
  it('UT-273 todo movimiento del Árbol tiene clase de animación y los 60 más usados, animación propia', () => {
    const kinds = moveFxKinds as Record<string, FxKind | undefined>
    const sets = [...arbolPool.sets, ...arbolTrainers.trainers.flatMap((trainer) => trainer.pool)]
    for (const move of new Set(sets.flatMap((set) => set.moves))) expect(kinds[move], move).toBeDefined()
    expect(kinds).toMatchObject({ moonblast: 'shot', playrough: 'hit', liquidation: 'hit', grassyterrain: 'weather', partingshot: 'drop' })
    for (const move of ['knockoff', 'defog', 'moonblast', 'dazzlinggleam', 'playrough', 'thunderfang', 'memento', 'solarblade']) expect(CUSTOM_EFFECTS[move], move).toBeDefined()
    expect(effectFor('fairywind', 'shot', 'Fairy')).toBe(SPECIAL_BY_TYPE.Fairy)
  })
})


// Jose, 15/12/2026: en el Árbol (lienzo de 400 × 240) Surf y los climas se quedaban en los 256 px de la izquierda.
describe('efectos de pantalla completa en el lienzo del Árbol', () => {
  const maxX = (effect: Effect, width: number, height: number) => {
    let max = 0
    for (let step = 1; step < 20; step += 1) {
      const prng = new Prng('w')
      effect.draw({ dot: (x) => { max = Math.max(max, x) } }, step / 20, {
        // Centros de cada Pokémon en la pantalla del Árbol (UsumTopScreen) y en la del PWT.
        ...(width === 400 ? { user: { x: 85, y: 176 }, target: { x: 297, y: 115 } } : { user: { x: 62, y: 110 }, target: { x: 186, y: 78 } }),
        type: 'Water', ...fxColorsFor('Water'), width, height, random: () => prng.next(),
      })
    }
    return max
  }

  it.each(['surf', 'raindance', 'sunnyday', 'sandstorm', 'hail', 'blizzard', 'tailwind'])('%s llega al borde derecho de 400 px y no pasa de 256 en el PWT', (id) => {
    const effect = CUSTOM_EFFECTS[id]
    expect(maxX(effect, 400, 240)).toBeGreaterThan(360)
    expect(maxX(effect, 256, 192)).toBeLessThanOrEqual(266)
  })
})
