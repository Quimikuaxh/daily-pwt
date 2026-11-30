import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { getDailyChallenge } from '../../core/challenge'
import { makeGameData } from '../../test-utils/fixtures'
import { mkView, pMon, rMon } from '../../test-utils/view'
import { speciesSprite } from '../common/spriteUrls'
import { avatarForSeed } from './introAssets'
import { TopScreen } from './TopScreen'
import boxes from '../../generated/arbol/sprite-boxes.json'
import { battleSpriteFit } from './battleSpriteFit'

// El set mantiene su especie base: la instantánea del motor entrega la forma visual por separado (DEC-110/115).
describe('forma mega en el combate actual', () => {
  it('elige el sprite y la sombra de la forma sin cambiar la identidad del Pokémon', () => {
    const data = makeGameData()
    data.dex.species.garchompmega = { ...data.dex.species.garchomp, id: 'garchompmega', spriteId: 'garchomp-mega' }
    const mon = { ...pMon('garchomp', 183, 183), forme: 'garchompmega' }
    const view = mkView({ player: [mon], rival: [rMon('snorlax')] })
    const { container } = render(<TopScreen view={view} data={data} challenge={getDailyChallenge('2026-10-17', data)} introPhase="done" switchAnim={null} avatar={avatarForSeed('mega')} message={null} onAdvance={vi.fn()} />)
    const expected = speciesSprite(data.dex, 'garchompmega', 'back')
    expect(expected).toBeTruthy()
    expect(container.querySelector('.bt-mon-player .bt-sprite')?.getAttribute('src')).toBe(expected)
    expect(container.querySelector('.bt-mon-player .bt-shadow-img')?.getAttribute('src')).toBe(expected)
    expect(mon.species).toBe('garchomp')
  })
})

// El índice Gen 7 se inyecta desde la pantalla perezosa del Árbol; el PWT conserva sus imágenes y escala.
it.each([false, true])('recorta sprite y sombra solo si se inyecta X4a (Árbol: %s)', arbol => {
  const data = makeGameData()
  if (arbol) Object.assign(data.dex, { spriteMode: 'arbol' })
  const view = mkView({ player: [pMon('garchomp', 183, 183)], rival: [rMon('snorlax')] })
  const { container } = render(<TopScreen spriteBoxes={arbol ? boxes : undefined} view={view} data={data} challenge={getDailyChallenge('2026-10-17', data)} introPhase="done" switchAnim={null} avatar={avatarForSeed('fit')} message={null} onAdvance={vi.fn()} />)
  const sprite = container.querySelector('.bt-mon-player .bt-sprite')!
  const shadow = container.querySelector('.bt-mon-player .bt-shadow-img')!
  expect(sprite.tagName).toBe(arbol ? 'SPAN' : 'IMG')
  if (arbol) {
    const fit = battleSpriteFit(boxes.back.garchomp, 'back')
    expect(sprite).toHaveStyle({ width: `${fit.width}px`, overflow: 'hidden' })
    expect(parseFloat((sprite as HTMLElement).style.height)).toBeCloseTo(fit.height, 3)
    expect(shadow.getAttribute('style')).toBe(sprite.getAttribute('style'))
    expect(sprite.querySelector('img')).toHaveAttribute('src', speciesSprite(data.dex, 'garchomp', 'back'))
  }
})
