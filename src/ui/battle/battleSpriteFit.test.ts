import { describe, expect, it } from 'vitest'
import boxes from '../../generated/arbol/sprite-boxes.json'
import { battleSpriteFit } from './battleSpriteFit'
import { playerSpriteBottom, playerSpriteScale } from './playerSpriteAnchor'

describe('sprites X4a en el campo provisional del Árbol', () => {
  for (const side of ['front', 'back'] as const) {
    it(`${side}: todas las especies y megas caben en su espacio y eliminan el margen transparente`, () => {
      for (const box of Object.values(boxes[side])) {
        const fit = battleSpriteFit(box, side)
        const [left, top, right, bottom] = box
        const scale = fit.width / (right - left)
        expect(fit.width).toBeLessThanOrEqual(side === 'back' ? 72 : 88)
        expect(fit.height).toBeLessThanOrEqual((side === 'back' ? 64 : 72) + 1e-10)
        expect(fit.image.left + left * scale).toBeCloseTo(0)
        expect(fit.image.top + top * scale).toBeCloseTo(0)
        expect(fit.image.top + bottom * scale).toBeCloseTo(fit.height)
        if (side === 'back') {
          expect(fit.width * playerSpriteScale(fit.height)).toBeLessThanOrEqual(144)
          expect(playerSpriteBottom(fit.height) - fit.height * playerSpriteScale(fit.height)).toBeGreaterThanOrEqual(0)
        }
      }
    })
  }
  it.each(['garchomp', 'wailord', 'steelix', 'steelix-mega', 'garchomp-mega'])(
    '%s: reduce también los sprites grandes, sin depender de un límite de alto Gen 5', id => {
      const box = boxes.back[id as keyof typeof boxes.back]
      expect(box).toBeDefined()
      expect(battleSpriteFit(box, 'back').width).toBeLessThan(box[2] - box[0])
    },
  )
})
