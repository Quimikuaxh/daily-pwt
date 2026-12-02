import { describe, expect, it } from 'vitest'
import index from '../../generated/arbol/sprites3d.json'
import { arbolSpritePlacement, arbolSpriteAnchor, type Sprite3d } from './arbolSpritePlacement'

import fixture from '../../test-utils/fixtures/arbol-sprites3d.json'

const samples = fixture.samples
const references: Record<string, Sprite3d> = { ...fixture.references, ...Object.fromEntries(samples.map(s => [s.name, s.v1])) }

const sprites: Record<string, Sprite3d> = index

function ink(metadata: Sprite3d, slot: Parameters<typeof arbolSpritePlacement>[1]) {
  const placed = arbolSpritePlacement(metadata, slot)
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
