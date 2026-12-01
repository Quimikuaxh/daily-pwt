import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { getDailyChallenge } from '../../../core/challenge'
import { makeGameData } from '../../../test-utils/fixtures'
import { mkView, pMon, rMon } from '../../../test-utils/view'
import { avatarForSeed } from '../introAssets'
import { arbolBattleSprite, arbolField, UsumTopScreen, usumMessageLines } from './UsumTopScreen'
import { speciesSprite } from '../../common/spriteUrls'
import { usumStageScaleFor, USUM_STAGE_HEIGHT, USUM_STACKED_HEIGHT } from './usumStageScale'
import { usumTextWidth } from './UsumText'
import { ConsoleStage } from '../../console/ConsoleStage'
import { usumTheme } from '../../console/themes/usum'
import { n2b2Theme } from '../../console/themes/n2b2'
import boxes from '../../../generated/arbol/sprite-boxes.json'
import { battleSpriteFit } from '../battleSpriteFit'

import { loadArbolData } from '../../../data/arbolData'
import { getArbolChallenge } from '../../../core/arbol/challenge'
import { arbolBattleChallenge, arbolPresentationData } from '../../arbol/arbolModel'
import { arbolSpritePlacement } from '../../common/arbolSpritePlacement'
import sprites3d from '../../../generated/arbol/sprites3d.json'

function mount(over = {}) {
  const data = makeGameData()
  const challenge = getDailyChallenge('2026-10-17', data)
  const onAdvance = vi.fn()
  const props = { data, challenge, view: mkView(), introPhase: 'done' as const, switchAnim: null, avatar: avatarForSeed('s'), onAdvance, message: null, reducedMotion: true, spriteBoxes: boxes, ...over }
  return { ...render(<UsumTopScreen {...props} />), ...props }
}

describe('pantalla superior del Árbol', () => {
  it('aplica en el combate real los tres encuadres de la maqueta compartida', () => {
    const data = arbolPresentationData(loadArbolData())
    const challenge = arbolBattleChallenge(getArbolChallenge('2026-11-30', loadArbolData()))
    challenge.trainer = { ...challenge.trainer, id: 'cintia' }
    const { container } = mount({ data, challenge,
      view: mkView({ player: [pMon('incineroar')], rival: [rMon('garchomp')] }) })
    for (const [selector, metadata, slot] of [
      ['.usum-trainer', sprites3d['cintia-front'], 'trainer'],
      ['.bt-mon-player', sprites3d['incineroar-back'], 'back'],
      ['.bt-mon-rival', sprites3d['garchomp-front'], 'front'],
    ] as const) {
      const style = (container.querySelector(selector) as HTMLElement).style
      const expected = arbolSpritePlacement(metadata, slot)
      for (const key of ['left', 'top', 'width', 'height'] as const) expect(parseFloat(style[key])).toBeCloseTo(expected[key])
    }
  })

  it.each(['rojo', 'azul', 'cintia', 'sina'])('elige el escenario publicado según %s', id => {
    const data = makeGameData()
    const challenge = getDailyChallenge('2026-10-17', data)
    challenge.trainer = { ...challenge.trainer, id }
    const { container } = mount({ challenge })
    expect(container.querySelector('.usum-field')).toHaveAttribute('src', expect.stringContaining(`/escenario/${arbolField(id)}.png`))
  })

  it('conserva el sprite de la forma y el recorte de X4a sin cambiar la identidad del HUD', () => {
    const data = makeGameData()
    data.dex.species.garchompmega = { ...data.dex.species.garchomp, id: 'garchompmega', spriteId: 'garchomp-mega' }
    const mon = pMon('garchomp', 60, 183, { forme: 'garchompmega' })
    const { container } = mount({ data, view: mkView({ player: [mon], rival: [rMon('snorlax')] }) })
    const sprite = container.querySelector('.bt-mon-player .bt-sprite')!
    expect(sprite.querySelector('img')).toHaveAttribute('src', arbolBattleSprite(data.dex, mon, 'back'))
    const fit = battleSpriteFit(boxes.back['garchomp-mega'], 'back')
    expect(parseFloat((sprite as HTMLElement).style.width)).toBeCloseTo(fit.width)
    expect(screen.getByTestId('player-hp')).toHaveTextContent('Garchomp')
    expect(screen.getByTestId('player-hp')).toHaveTextContent('60/183')
    expect(screen.getByTestId('rival-hp')).toHaveTextContent('100%')
    expect(screen.getByTestId('rival-hp')).not.toHaveTextContent('/')
  })

  it('respeta sustituto, estado, invisibilidad y ausencia de sprite', () => {
    const data = makeGameData()
    const mon = pMon('garchomp', 80, 183, { substitute: true, semiInvulnerable: true, status: 'par' })
    const { container } = mount({ data, view: mkView({ player: [mon] }) })
    expect(container.querySelector('.bt-mon-player')).toHaveStyle({ visibility: 'hidden' })
    expect(container.querySelector('.bt-mon-player img')).toHaveAttribute('src', expect.stringContaining('substitute'))
    expect(screen.getByTestId('player-hp')).toHaveTextContent('Paralizado')
    expect(arbolBattleSprite(data.dex, pMon('noexiste'), 'front')).toBeNull()
    expect(arbolBattleSprite(data.dex, pMon('garchomp'), 'front')).toBe(speciesSprite(data.dex, 'garchomp', 'front'))
  })

  it('si falla el WebP recupera el GIF X4a con su recorte, y si también falla muestra el nombre', () => {
    const source = loadArbolData()
    const data = arbolPresentationData(source)
    const challenge = arbolBattleChallenge(getArbolChallenge('2026-11-30', source))
    const mon = pMon('garchomp')
    const { container } = mount({ data, challenge, view: mkView({ player: [mon] }) })
    const image = () => container.querySelector('.bt-mon-player img')!
    expect(image()).toHaveAttribute('src', expect.stringContaining('arbol3d/garchomp-back.webp'))
    fireEvent.error(image())
    expect(image()).toHaveAttribute('src', speciesSprite(data.dex, 'garchomp', 'back'))
    const fit = battleSpriteFit(boxes.back.garchomp, 'back')
    expect(parseFloat((container.querySelector('.bt-mon-player .bt-sprite') as HTMLElement).style.width)).toBeCloseTo(fit.width)
    fireEvent.error(image())
    expect(container.querySelector('.bt-mon-player img')).toBeNull()
    expect(container.querySelector('.bt-mon-player')).toHaveTextContent('Garchomp')
  })

  it('anuncia el mensaje completo una vez y permite adelantarlo con el ratón', () => {
    const text = '¡Garchomp ha usado Terremoto!'
    const { container, onAdvance } = mount({ message: text })
    expect(screen.getByRole('status')).toHaveTextContent(text)
    fireEvent.click(container.querySelector('.usum-message')!)
    expect(onAdvance).toHaveBeenCalledOnce()
    expect(container.querySelector('canvas[data-usum-font="general"]')).toBeInTheDocument()
  })

  it('ajusta mensajes a los avances de la ROM sin perder palabras aunque excedan dos líneas', () => {
    const text = 'Un mensaje de combate bastante largo con varias palabras '.repeat(5).trim()
    const lines = usumMessageLines(text)
    expect(lines).toHaveLength(2)
    expect(lines.join(' ')).toBe(text)
    expect(usumTextWidth(lines[0])).toBeLessThanOrEqual(370)
  })

  it.each([360, 400, 768, 1920])('la consola cabe a %i px y reserva ambas pantallas', width => {
    const stage = usumStageScaleFor(width, 900)
    expect(stage.scale * 400).toBeLessThanOrEqual(width)
    expect(stage.scale * (stage.layout === 'stacked' ? USUM_STACKED_HEIGHT : USUM_STAGE_HEIGHT) + 100).toBeLessThanOrEqual(900)
    if (width === 360) expect(stage.scale).toBe(.9)
  })

  it.each([[1280, 800], [1600, 900]])('muestra los paneles y la barra de escritorio a %i × %i', (width, height) => {
    const stage = usumStageScaleFor(width, height)
    expect(stage.layout).toBe('panels')
    const frame = stage.frame ? 72 : 0
    expect(2 * 380 * stage.sideZoom + 400 * stage.scale + frame + 56).toBeLessThanOrEqual(width)
  })

  it('reserva la táctil ampliada sin solapar los contadores en móvil de 375 px', () => {
    const stage = usumStageScaleFor(375, 812)
    expect(stage.layout).toBe('stacked')
    expect(stage.scale * 400).toBeGreaterThanOrEqual(371)
    expect(stage.scale * USUM_STACKED_HEIGHT + 100).toBeLessThanOrEqual(812)
  })

  it('el tema centra la pantalla inferior de 320 px y conserva los tamaños del PWT', () => {
    const { container, rerender } = render(<ConsoleStage theme={usumTheme} scale={1} screens={['superior', 'inferior']} />)
    const screens = container.querySelectorAll('.console-screen')
    expect(screens[0]).toHaveStyle({ width: '400px', height: '240px' })
    expect(screens[1]).toHaveStyle({ width: '320px', height: '240px', marginInline: 'auto' })
    rerender(<ConsoleStage theme={n2b2Theme} scale={1} screens={['superior', 'inferior']} />)
    expect((container.querySelector('.console-screen') as HTMLElement).style.width).toBe('')
    expect((container.querySelector('.console-stage') as HTMLElement).style.getPropertyValue('--screen-w')).toBe('256px')
  })
})
