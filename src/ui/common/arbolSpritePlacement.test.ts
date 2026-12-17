import arbolRules from '../../core/arbol/arbol-rules.json'
import { describe, expect, it } from 'vitest'
import index from '../../generated/arbol/sprites3d.json'
import heights from '../../generated/arbol/heights.json'
import { type ArbolSize, ARBOL_SIZE, arbolRivalHeight, arbolSpritePlacement, arbolSpriteAnchor, arbolTrainerReference, TRAINER_DEPTH, TRAINER_NUDGE, type Sprite3d } from './arbolSpritePlacement'

import fixture from '../../test-utils/fixtures/arbol-sprites3d.json'

const samples = fixture.samples
const references: Record<string, Sprite3d> = { ...fixture.references, ...Object.fromEntries(samples.map(s => [s.name, s.v1])) }

const sprites: Record<string, Sprite3d> = index
// Sina no tiene modelo propio y usa su sprite 2D (DEC-131).
const TRAINERS = Object.fromEntries(arbolRules.trainerIds.filter(id => id !== 'sina').map(id => [id, true]))

function ink(metadata: Sprite3d, slot: Parameters<typeof arbolSpritePlacement>[1], options: Parameters<typeof arbolSpritePlacement>[2] = {}) {
  const placed = arbolSpritePlacement(metadata, slot, options)
  const factor = placed.width / metadata.width
  const [l, t, r, b] = metadata.bounds
  return { left: placed.left + l * factor, top: placed.top + t * factor,
    right: placed.left + r * factor, bottom: placed.top + b * factor, height: (b - t) * factor }
}

describe('colocación 3D compartida entre maqueta y combate', () => {
  it('conserva la escala y el origen de la presentación del entrenador', () => {
    const metadata = references['cintia-front']
    const placed = arbolSpritePlacement(metadata, 'intro')
    expect(placed.width).toBeCloseTo(384 * .65)
    expect(placed.left + arbolSpriteAnchor(metadata)[0] * .65).toBeCloseTo(200)
    expect(placed.top + arbolSpriteAnchor(metadata)[1] * .65).toBeCloseTo(220)
  })

  it.each([
    ['cintia-front', 'trainer', 285, 32, 162],
    ['garchomp-front', 'front', 219, 24, 162],
    ['incineroar-back', 'back', -50, 34, 274],
  ] as const)('conserva el encuadre aprobado de %s', (id, slot, left, top, size) => {
    const placed = arbolSpritePlacement(references[id], slot)
    expect(placed.left).toBeCloseTo(left)
    expect(placed.top).toBeCloseTo(top)
    expect(placed.width).toBeCloseTo(size)
    expect(placed.height).toBeCloseTo(size)
  })

  it('compensa spriteScale y mantiene el encuadre de combate sin usar alturas físicas', () => {
    const original = sprites['garchomp-front']
    const reframed = { ...original, spriteScale: original.spriteScale / 2,
      anchor: arbolSpriteAnchor(original).map(n => 192 + (n - 192) / 2),
      bounds: original.bounds.map(n => 192 + (n - 192) / 2) }
    const expected = ink(original, 'front')
    const actual = ink(reframed, 'front')
    for (const key of ['left', 'top', 'right', 'bottom', 'height'] as const) expect(actual[key]).toBeCloseTo(expected[key])
    expect(ink(original, 'front').height).toBeGreaterThan(ink(sprites['cintia-front'], 'trainer').height)
    // Lurantis (0,9 m) ya no se agranda por encima del entrenador.
    expect(ink(sprites['lulu-front'], 'trainer').height).toBeGreaterThan(ink(sprites['lurantis-front'], 'front').height)
    // Lucario (1,2 m) queda claramente por debajo del entrenador, como en la proporción real.
    expect(ink(sprites['lucario-front'], 'front').height).toBeLessThan(ink(sprites['cintia-front'], 'trainer').height * .8)
  })

  it.each(['rotom-back', 'ribombee-back', 'lurantis-back', 'manectric-back', 'wailord-back'])('da un tamaño de combate legible a %s', id => {
    const box = ink(sprites[id], 'back')
    expect(Math.max(box.right - box.left, box.height)).toBeGreaterThanOrEqual(104 - 1e-8)
  })

  it('conserva la escala relativa real de Manectric frente a Typhlosion y Rotom', () => {
    const manectric = ink(sprites['manectric-back'], 'back')
    const typhlosion = ink(sprites['typhlosion-back'], 'back')
    const rotom = ink(sprites['rotom-back'], 'back')
    expect(sprites['manectric-back'].spriteScale).toBeCloseTo(1.9460897149977812)
    expect(manectric.height).toBeLessThan(typhlosion.height)
    expect(manectric.height).toBeGreaterThan(rotom.height)
    expect(manectric.height / typhlosion.height).toBeCloseTo(1.640715393478476 / 1.9460897149977812)
    expect(manectric.left).toBeGreaterThanOrEqual(0)
    expect(manectric.top).toBeGreaterThanOrEqual(36)
    expect(manectric.bottom - manectric.height * .4).toBeLessThanOrEqual(198)
  })

  it('acerca modelos diminutos sin deformarlos ni cambiar las referencias grandes', () => {
    // Joltik y Cutiefly no están publicados en el pool. Simula sus dimensiones
    // extremas para cubrir el encuadre, sin atribuirles un asset inexistente.
    for (const size of [10, 20, 40]) {
      const small: Sprite3d = { width: 384, height: 384, spriteScale: 1, anchor: [192, 307], bounds: [192 - size, 307 - size, 192 + size, 307] }
      for (const slot of ['front', 'back'] as const) {
        const box = ink(small, slot)
        expect(box.right - box.left).toBeCloseTo(slot === 'front' ? 72 : 104)
        expect((box.right - box.left) / box.height).toBeCloseTo(2)
      }
    }
  })

  it.each(['wailord-back', 'steelix-back', 'ribombee-back', 'manectric-back'])('mantiene visible %s sobre el HUD', id => {
    const box = ink(sprites[id], 'back')
    expect(box.top).toBeGreaterThanOrEqual(36 - 1e-8)
    expect(box.left).toBeGreaterThanOrEqual(-50 - 1e-8)
    expect(box.right).toBeLessThanOrEqual(236 + 1e-8)
    expect(box.bottom).toBeLessThanOrEqual(198 + box.height * .4 + 1e-8)
  })

  it('acota todas las poses publicadas, incluidas megas y entrenadores, sin invadir el HUD rival', () => {
    for (const [id, metadata] of Object.entries(sprites)) {
      const back = id.endsWith('-back')
      const box = ink(metadata, back ? 'back' : 'front')
      expect(box.top, id).toBeGreaterThanOrEqual((back ? 36 : 32) - 1e-8)
      expect(box.left, id).toBeGreaterThanOrEqual((back ? -50 : 180) - 1e-8)
      expect(box.right, id).toBeLessThanOrEqual((back ? 236 : 395) + 1e-8)
      expect(box.bottom, id).toBeLessThanOrEqual((back ? Math.min(308, 198 + box.height * .4) : 190) + 1e-8)
    }
  })
})

describe('tamaño del rival según su altura y entrenador retrasado (Jose, 16/12/2026)', () => {
  const sizeOf = (species: string) => (heights as Record<string, ArbolSize>)[species]
  const sized = (species: string) => ink(sprites[`${species}-front`], 'front', { size: sizeOf(species) })
  // Alto en pantalla de la silueta en un fotograma típico (la mediana con la que se calcula el tamaño).
  const frame = (species: string) => { const box = sized(species); return box.height * sizeOf(species).frameHeight / (sprites[`${species}-front`].bounds[3] - sprites[`${species}-front`].bounds[1]) }

  it('hay altura para cada Pokémon con modelo frontal', () => {
    const fronts = Object.keys(sprites).filter(id => id.endsWith('-front')).map(id => id.slice(0, -6)).filter(id => !(id in TRAINERS))
    for (const species of fronts) {
      expect(sizeOf(species)?.heightm, species).toBeGreaterThan(0)
      const [, top, , bottom] = sprites[`${species}-front`].bounds
      expect(sizeOf(species).frameHeight, species).toBeLessThanOrEqual(bottom - top)
    }
  })

  // Cambio de requisito (Jose, 17/12/2026): exponente 0,75 también por encima de 1,6 m; con la raíz cúbica Xerneas (3 m) salía pequeño.
  it('un Pokémon de 1,6 m mide lo que el entrenador; exponente 0,75 por encima y por debajo, y mínimo', () => {
    expect(arbolRivalHeight(1.6)).toBeCloseTo(92)
    expect(arbolRivalHeight(.8)).toBeCloseTo(92 * .5 ** .75)
    // Toucannon (1,1 m) frente a Trevenant (1,5 m): 79 %, no el 86 % de la raíz cuadrada.
    expect(arbolRivalHeight(1.1) / arbolRivalHeight(1.5)).toBeCloseTo(.792, 2)
    expect(arbolRivalHeight(1.6 * 8)).toBeCloseTo(92 * 8 ** .75)
    expect(arbolRivalHeight(3)).toBeCloseTo(92 * (3 / 1.6) ** .75)
    expect(arbolRivalHeight(.1)).toBe(ARBOL_SIZE.minHeight)
  })

  // 92 px se fijó con los 14 originales y no se recalcula al añadir rivales: cambiaría el tamaño aprobado de todos los Pokémon.
  it('la referencia de 1,6 m sigue cerca de la altura media de los entrenadores', () => {
    const trainers = Object.keys(TRAINERS).map(id => arbolTrainerReference(sprites[`${id}-front`]))
    expect(Math.abs(trainers.reduce((a, b) => a + b) / trainers.length - ARBOL_SIZE.referencePx)).toBeLessThan(6)
  })

  it('ordena las alturas reales frente al entrenador medio', () => {
    expect(frame('garchomp')).toBeGreaterThan(ARBOL_SIZE.referencePx)
    expect(frame('lucario')).toBeLessThan(ARBOL_SIZE.referencePx)
    expect(frame('pikachu')).toBeLessThan(frame('lucario'))
    expect(frame('lapras')).toBeGreaterThan(frame('garchomp'))
    // Drampa (3 m) toma su altura; el tope de alto (158 px) solo frena a los mayores.
    expect(frame('drampa')).toBeCloseTo(arbolRivalHeight(3))
    expect(frame('dialga')).toBeCloseTo(ARBOL_SIZE.maxHeight)
    // El tope de ancho no encoge a los alargados por debajo de otros mucho más bajos: Gyarados (6,5 m), Drampa (3 m).
    expect(frame('gyarados')).toBeGreaterThan(frame('drampa'))
    // Los voladores se miden por fotograma: Mandibuzz (1,2 m) mide en pantalla lo que Lucario (1,2 m).
    expect(frame('mandibuzz')).toBeCloseTo(frame('lucario'), 0)
  })

  // Cambio de requisito (Jose, 17/12/2026): el rival conserva el sitio de sus pies aunque no quepa; lo que sobra se corta en el borde de
  // la pantalla o pasa por detrás de su barra de vida. Antes se le empujaba dentro del hueco (y = 32 a 190, x hasta 395) y los grandes
  // acababan delante del entrenador, hacia el centro del campo.
  it('acota todos los rivales publicados y les deja los pies en su sitio', () => {
    for (const species of Object.keys(heights)) {
      const metadata = sprites[`${species}-front`]
      const placed = arbolSpritePlacement(metadata, 'front', { size: sizeOf(species) })
      const factor = placed.width / metadata.width
      const box = sized(species)
      const [ax, ay] = arbolSpriteAnchor(metadata)
      expect(box.right - box.left, species).toBeLessThanOrEqual(ARBOL_SIZE.maxWidth + 1e-8)
      expect(frame(species), species).toBeLessThanOrEqual(ARBOL_SIZE.maxHeight + 1e-8)
      expect(frame(species), species).toBeGreaterThanOrEqual(ARBOL_SIZE.minHeight - 1e-8)
      expect(box.left, species).toBeGreaterThanOrEqual(180 - 1e-8)
      expect(placed.top + ay * factor, species).toBeCloseTo(24 + 305.024738332918 * 162 / 384)
      // Solo se mueve a la derecha si cruzaría el borde izquierdo del hueco.
      if (box.left > 180 + 1e-6) expect(placed.left + ax * factor, species).toBeCloseTo(300)
    }
  })

  it('Aquiles va un poco a la derecha y hacia delante para no pisar el borde de la tarima', () => {
    const metadata = sprites['aquiles-front']
    const base = arbolSpritePlacement(metadata, 'trainer', { field: 't1' })
    const placed = arbolSpritePlacement(metadata, 'trainer', { field: 't1', trainerId: 'aquiles' })
    const [ax, ay] = arbolSpriteAnchor(metadata)
    expect(placed.width).toBeCloseTo(base.width)
    expect(placed.left + ax * placed.width / metadata.width).toBeCloseTo(base.left + ax * base.width / metadata.width + TRAINER_NUDGE.aquiles.dx)
    expect(placed.top + ay * placed.height / metadata.height).toBeCloseTo(base.top + ay * base.height / metadata.height - TRAINER_NUDGE.aquiles.dy)
    expect(arbolSpritePlacement(sprites['magno-front'], 'trainer', { field: 't1', trainerId: 'magno' })).toEqual(arbolSpritePlacement(sprites['magno-front'], 'trainer', { field: 't1' }))
  })

  it.each(['t1', 't2'] as const)('retrasa al entrenador en %s sin cambiar la referencia de 1,6 m', field => {
    const metadata = sprites['cintia-front']
    const base = arbolSpritePlacement(metadata, 'trainer')
    const placed = arbolSpritePlacement(metadata, 'trainer', { field })
    const depth = TRAINER_DEPTH[field]
    expect(placed.width).toBeCloseTo(base.width * depth.scale)
    const [ax, ay] = arbolSpriteAnchor(metadata)
    expect(placed.left + ax * placed.width / metadata.width).toBeCloseTo(base.left + ax * base.width / metadata.width + depth.dx)
    expect(placed.top + ay * placed.height / metadata.height).toBeCloseTo(base.top + ay * base.height / metadata.height - depth.dy)
    expect(arbolTrainerReference(metadata)).toBeCloseTo(ink(metadata, 'trainer').height)
  })
})

describe('contrato de encuadre v1/v2', () => {
  it.each(['front', 'back', 'trainer', 'intro'] as const)('conserva silueta y posición al ampliar y desplazar el render: %s', slot => {
    for (const sample of samples) {
      const original = sample.v1
      // Transformación exacta del lienzo: más píxeles para el mismo modelo.
      const zoom = 5
      const shift = [-650, -1100]
      const [x, y] = arbolSpriteAnchor(original)
      const reframed: Sprite3d = { ...original, spriteScale: original.spriteScale * zoom,
        anchor: { x: x * zoom + shift[0], y: y * zoom + shift[1] },
        bounds: original.bounds.map((n, i) => n * zoom + shift[i % 2]),
        framing: sample.renderV2.framing }
      const expected = ink(original, slot)
      const actual = ink(reframed, slot)
      for (const key of ['left', 'top', 'right', 'bottom', 'height'] as const) expect(actual[key], sample.name).toBeCloseTo(expected[key])
    }
  })

  it.each(samples)('consume los metadatos v2 reales de $name sin limitar el anclaje al lienzo', sample => {
    const sprite: Sprite3d = { ...sample.renderV2, bounds: sample.boundsV2 }
    expect(arbolSpriteAnchor(sprite)).toEqual([sample.renderV2.anchor.x, sample.renderV2.anchor.y])
    const slot = sample.name === 'lulu-front' ? 'trainer' : sample.name.endsWith('-back') ? 'back' : 'front'
    const box = ink(sprite, slot)
    expect(box.top).toBeGreaterThanOrEqual((slot === 'back' ? 36 : 32) - 1e-8)
    expect(box.right).toBeLessThanOrEqual((slot === 'back' ? 236 : slot === 'trainer' ? 400 : 395) + 1e-8)
    expect(box.bottom).toBeLessThanOrEqual((slot === 'back' ? Math.min(308, 198 + box.height * .4) : 190) + 1e-8)
    if (sample.name === 'rotom-back') {
      expect(sprite.spriteScale).toBeGreaterThan(1)
      expect(arbolSpriteAnchor(sprite)[1]).toBeGreaterThan(sprite.height)
      expect(Math.max(box.right - box.left, box.height)).toBeCloseTo(104)
    }
  })
})
