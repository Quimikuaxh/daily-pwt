import { fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { es } from '../../../i18n/es'
import { getDailyChallenge } from '../../../core/challenge'
import { makeGameData } from '../../../test-utils/fixtures'
import { mkView, pMon, rMon } from '../../../test-utils/view'
import { avatarForSeed } from '../introAssets'
import { arbolBattleSprite, arbolField, UsumTopScreen, usumMessageLines, usumHudRow, usumRivalThrowOffset, rivalShadow } from './UsumTopScreen'
import { speciesSprite } from '../../common/spriteUrls'
import { usumStageScaleFor, USUM_STAGE_HEIGHT, USUM_STACKED_HEIGHT } from './usumStageScale'
import { usumInkSpan, usumTextWidth } from './UsumText'
import { ConsoleStage } from '../../console/ConsoleStage'
import { usumTheme } from '../../console/themes/usum'
import { n2b2Theme } from '../../console/themes/n2b2'
import boxes from '../../../generated/arbol/sprite-boxes.json'
import { usumSendTiming } from './UsumSendOut'
import { BALL_SFX_MS, switchBallTimes } from '../../../hooks/battleSfx'
import { SWITCH_DURATIONS_MS } from '../../../hooks/useBattle'
import { USUM_INTRO_DURATIONS } from './usumIntroTimings'
import { battleSpriteFit } from '../battleSpriteFit'

import { loadArbolData } from '../../../data/arbolData'
import { getArbolChallenge } from '../../../core/arbol/challenge'
import { arbolBattleChallenge, arbolPresentationData } from '../../arbol/arbolModel'
import { arbolPokemonSize } from './arbolSprites3d'
import { arbolSpritePlacement, arbolTrainerHand } from '../../common/arbolSpritePlacement'
import sprites3d from '../../../generated/arbol/sprites3d.json'

function mount(over = {}) {
  const data = makeGameData()
  const challenge = getDailyChallenge('2026-10-17', data)
  const onAdvance = vi.fn()
  const props = { data, challenge, view: mkView(), introPhase: 'done' as const, switchAnim: null, avatar: avatarForSeed('s'), onAdvance, message: null, reducedMotion: true, spriteBoxes: boxes, ...over }
  return { ...render(<UsumTopScreen {...props} />), ...props }
}

describe('pantalla superior del Árbol', () => {
  it('con mensaje, la ficha del jugador sube por encima de la caja de texto', () => {
    const style = document.createElement('style')
    style.textContent = readFileSync('src/ui/battle/usum/usum.css', 'utf8')
    document.head.append(style)
    try {
      const quiet = mount()
      const field = quiet.container.querySelector('.usum-top')!
      const hud = () => quiet.container.querySelector('[data-testid="player-hp"] > div') as HTMLElement
      expect(field).not.toHaveAttribute('data-message')
      expect(getComputedStyle(hud()).transform).toBe('translateY(-5px)')
      quiet.rerender(<UsumTopScreen {...quiet} message="¡Adelante, Landorus!" />)
      expect(field).toHaveAttribute('data-message')
      // La caja de mensaje ocupa y = 194–240; la ficha (y ≈ 203) sube 48 px más para quedar encima.
      expect(getComputedStyle(hud()).transform).toBe('translateY(-53px)')
    } finally { style.remove() }
  })

  it('aplica en el combate real los tres encuadres de la maqueta compartida', () => {
    const data = arbolPresentationData(loadArbolData())
    const challenge = arbolBattleChallenge(getArbolChallenge('2026-11-30', loadArbolData()))
    challenge.trainer = { ...challenge.trainer, id: 'cintia' }
    const { container } = mount({ data, challenge,
      view: mkView({ player: [pMon('incineroar')], rival: [rMon('garchomp')] }) })
    // Entrenador retrasado en t1 y rival según su altura (Jose, 16/12/2026).
    for (const [selector, metadata, slot, options] of [
      ['.usum-trainer', sprites3d['cintia-front'], 'trainer', { field: 't1' }],
      ['.bt-mon-player', sprites3d['incineroar-back'], 'back', {}],
      ['.bt-mon-rival', sprites3d['garchomp-front'], 'front', { size: arbolPokemonSize('garchomp') }],
    ] as const) {
      const style = (container.querySelector(selector) as HTMLElement).style
      const expected = arbolSpritePlacement(metadata, slot, options)
      for (const key of ['left', 'top', 'width', 'height'] as const) expect(parseFloat(style[key])).toBeCloseTo(expected[key])
    }
  })

  it.each([1, 2, 4])('conserva lienzo, escala y origen del entrenador entre fases a x%i', speed => {
    const p = mount({ introPhase: 'enter', speed, reducedMotion: false })
    const trainer = p.container.querySelector('.usum-trainer')!
    const placement = trainer.getAttribute('style')
    const source = trainer.getAttribute('src')
    for (const phase of ['challenge', 'rivalSend', 'playerSend', 'done'] as const) {
      p.rerender(<UsumTopScreen {...p} introPhase={phase} speed={speed} reducedMotion={false} />)
      expect(p.container.querySelector('.usum-trainer')).toBe(trainer)
      expect(trainer.getAttribute('style')).toBe(placement)
      expect(trainer.getAttribute('src')).toBe(source)
      expect(p.container.querySelector('.usum-top')).toHaveStyle({ '--speed': String(speed) })
    }
  })

  it.each([1, 2, 4])('mantiene posición y escala definitivas en toda la intro a x%i', speed => {
    const css = readFileSync('src/ui/battle/usum/usum.css', 'utf8')
    const style = document.createElement('style')
    style.textContent = css
    document.head.append(style)
    try {
      const p = mount({ introPhase: 'enter', speed, reducedMotion: false })
      const trainer = p.container.querySelector('.usum-trainer') as HTMLElement
      const placement = trainer.getAttribute('style')
      for (const phase of ['loading', 'vs', 'iris', 'enter', 'challenge', 'rivalSend', 'playerSend', 'done'] as const) {
        p.rerender(<UsumTopScreen {...p} introPhase={phase} speed={speed} reducedMotion={false} />)
        expect(trainer.getAttribute('style')).toBe(placement)
        expect(getComputedStyle(trainer).transform).toBe('none')
        expect(getComputedStyle(trainer).animation).toBe('none')
      }
      expect(USUM_INTRO_DURATIONS.enter).toBe(450)
      p.rerender(<UsumTopScreen {...p} introPhase="enter" reducedMotion />)
      expect(getComputedStyle(trainer).animation).toBe('none')
      expect(p.container.querySelector('.usum-poke-iris')).toHaveStyle({ display: 'none' })
    } finally { style.remove() }
  })

  // Los lienzos son transparentes y reservan la celda entera: pueden solaparse; lo que no se toca es la tinta (Jose, 10/12/2026: con 12 px
  // entre lienzos no cabía «Tentacruel»).
  it.each([['player', 'F'], ['player', 'M'], ['rival', 'F'], ['rival', 'M']] as const)('separa la tinta real de nombre, género y Lv en %s (%s)', (side, gender) => {
    const data = makeGameData()
    const challenge = getDailyChallenge('2026-10-17', data)
    const member = (side === 'player' ? challenge.playerTeam : challenge.rivalTeam)[0]
    member.gender = gender
    const view = mkView({ [side]: [side === 'player' ? pMon(member.species) : rMon(member.species)] })
    const { container } = mount({ data, challenge, view })
    const [name, symbol, level] = [...container.querySelectorAll(`[data-testid="${side}-hp"] canvas`)] as HTMLCanvasElement[]
    // El lienzo empieza 1 px antes del origen del texto (contorno).
    const origin = (canvas: HTMLCanvasElement) => parseFloat(canvas.style.left) + 1
    const nameText = usumHudRow(data.names.species[member.species] ?? member.species, gender, member.level ?? 50).nameText
    expect(origin(name) + usumInkSpan(nameText, 'combate').end + 4).toBeLessThanOrEqual(origin(symbol) + usumInkSpan(gender, 'numeros').start)
    expect(origin(symbol) + usumInkSpan(gender, 'numeros').end + 4).toBeLessThanOrEqual(origin(level) + usumInkSpan('l', 'numeros').start)
  })

  it.each(['Typhlosion', 'Talonflame', 'Manectric', 'Tentacruel', 'Crabominable'])('reserva género y nivel tras %s con los avances de la ROM y sin cortarlo', name => {
    for (const gender of ['F', 'M', undefined] as const) {
      for (const level of [50, 100]) {
        const row = usumHudRow(name, gender, level)
        // En el Árbol todos van a nivel 50: ahí ningún nombre se corta.
        if (level === 50) expect(row.nameText).toBe(name)
        expect(row.nameX + usumInkSpan(row.nameText, 'combate').end + 4).toBeLessThanOrEqual(row.genderX)
        if (gender) expect(row.genderX + usumInkSpan(gender, 'numeros').end + 4).toBeLessThanOrEqual(row.levelX)
        expect(row.levelX + usumTextWidth('l', 'numeros')).toBe(row.numberX)
        expect(row.numberX + usumTextWidth(String(level), 'numeros')).toBe(120)
      }
    }
  })

  it.each(['rival', 'player'] as const)('comparte destello y crecimiento entre intro y relevo de %s sin recolocar el sprite', side => {
    const phase = side === 'rival' ? 'rivalSend' : 'playerSend'
    const p = mount({ introPhase: phase, reducedMotion: false })
    const mon = p.container.querySelector(`.bt-mon-${side}`)!
    const initial = mon.getAttribute('style')
    expect(mon.querySelector('.usum-send-out')).toHaveAttribute('data-send', phase)
    expect(mon.querySelector('.usum-send-ball')).toBeInTheDocument()
    expect(mon.querySelector('.usum-send-flash')).toBeInTheDocument()
    p.rerender(<UsumTopScreen {...p} introPhase="done" switchAnim={`${side}-send`} reducedMotion={false} />)
    expect(mon.querySelector('.usum-send-out')).toHaveAttribute('data-send', 'switch')
    expect(mon.getAttribute('style')).toBe(initial)
    p.rerender(<UsumTopScreen {...p} introPhase="done" switchAnim={null} reducedMotion={false} />)
    expect(mon.getAttribute('style')).toBe(initial)
    expect(mon.querySelector('.usum-send-ball')).toBeNull()
    expect(mon.querySelector('.usum-send-flash')).toBeNull()
  })

  it('mantiene al debilitado para su caída y monta el relevo con su propio efecto', () => {
    const p = mount({ view: mkView({ player: [pMon('garchomp', 0, 183, { fainted: true })] }), reducedMotion: false })
    const fallen = p.container.querySelector('.bt-mon-player')!
    expect(fallen).toHaveAttribute('data-fainted', 'true')
    expect((fallen as HTMLElement).style.visibility).not.toBe('hidden')
    p.rerender(<UsumTopScreen {...p} view={mkView({ player: [pMon('snorlax')] })} switchAnim="player-send" reducedMotion={false} />)
    const replacement = p.container.querySelector('.bt-mon-player')!
    expect(replacement).not.toBe(fallen)
    expect(replacement).toHaveAttribute('data-fainted', 'false')
    expect(replacement.querySelector('.usum-send-out')).toHaveAttribute('data-send', 'switch')
  })

  it('distingue retirada y envío en el cambio voluntario y marca la preferencia de movimiento', () => {
    const p = mount({ switchAnim: 'player', switchStage: 'recall' })
    expect(p.container.querySelector('.bt-mon-player .usum-send-ball')).toBeNull()
    p.rerender(<UsumTopScreen {...p} switchAnim="player" switchStage="send" />)
    expect(p.container.querySelector('.bt-mon-player .usum-send-out')).toHaveAttribute('data-send', 'switch')
    expect(p.container.querySelector('.usum-top')).toHaveAttribute('data-reduced-motion', 'true')
  })

  it('suprime destello y desplazamiento y oculta al debilitado con animaciones desactivadas', () => {
    const style = document.createElement('style')
    // Incluye el CSS compartido para detectar animaciones N2/B2 que pudieran imponerse por especificidad.
    style.textContent = readFileSync('src/ui/battle/battle.css', 'utf8') + readFileSync('src/ui/battle/usum/usum.css', 'utf8')
    document.head.append(style)
    try {
      const p = mount({ introPhase: 'playerSend', reducedMotion: true })
      const appearance = p.container.querySelector('.bt-mon-player .usum-appearance')!
      expect(getComputedStyle(appearance).animation).toBe('none')
      expect(getComputedStyle(p.container.querySelector('.usum-send-flash')!).display).toBe('none')
      expect(getComputedStyle(p.container.querySelector('.usum-trainer')!).animation).toBe('none')
      p.rerender(<UsumTopScreen {...p} view={mkView({ player: [pMon('garchomp', 0, 183, { fainted: true })] })} />)
      expect(getComputedStyle(p.container.querySelector('.bt-mon-player')!).visibility).toBe('hidden')
    } finally { style.remove() }
  })

  it.each(['rivalSend', 'playerSend', 'switch'] as const)('sincroniza el crecimiento de %s con la apertura y la duración del motor', kind => {
    const timing = usumSendTiming(kind)
    const ball = kind === 'switch' ? switchBallTimes(true) : BALL_SFX_MS[kind]
    expect(timing.throwAt).toBe(ball.throw)
    expect(timing.openAt).toBe(ball.open)
    expect(timing.duration).toBe(kind === 'switch' ? SWITCH_DURATIONS_MS.send : USUM_INTRO_DURATIONS[kind])
    expect(timing.duration - timing.openAt).toBeGreaterThanOrEqual(400)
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


describe('sombra del rival', () => {
  // Jose, 17/12/2026: la sombra fija de 52 × 8 en el origen apenas se veía bajo Groudon o Kyogre, y sus patas delanteras quedaban fuera.
  it('mide la mitad del ancho de su silueta, mínimo 52, y cubre la huella hasta su punto más bajo', () => {
    const grounded = { width: 384, bounds: [0, 0, 384, 300], anchor: [192, 260] }
    expect(rivalShadow(grounded, { width: 192 })).toEqual({ left: 96, top: 130 + 10, width: 96, height: 20 + 9.6 })
    const floating = { width: 384, bounds: [100, 0, 284, 200], anchor: { x: 192, y: 260 } }
    expect(rivalShadow(floating, { width: 96 })).toEqual({ left: 48, top: 65, width: 52, height: 52 * .2 })
  })
})

describe('mensajes y estados USUM', () => {
  it.each(['Una línea', 'Primera línea\nSegunda línea'])('centra el mensaje %s dentro de los 46 px y deja margen a descendentes', message => {
    const { container } = mount({ message })
    const canvases = [...container.querySelectorAll('.usum-message canvas')] as HTMLCanvasElement[]
    expect(canvases).toHaveLength(message.includes('\n') ? 2 : 1)
    for (const canvas of canvases) {
      expect(parseFloat(canvas.style.top)).toBeGreaterThanOrEqual(4)
      expect(parseFloat(canvas.style.top) + parseFloat(canvas.style.height)).toBeLessThanOrEqual(46)
    }
    if (canvases.length === 1) expect(canvases[0]).toHaveStyle({ top: '11px' })
    else expect(canvases.map(canvas => canvas.style.top)).toEqual(['4px', '22px'])
  })

  it.each(['par', 'brn', 'psn', 'tox', 'slp', 'frz'])('muestra la placa ROM %s junto a ambas barras y conserva el anuncio oculto', status => {
    mount({ view: mkView({ player: [pMon('garchomp', 80, 183, { status })], rival: [rMon('starmie', 100, { status })] }) })
    for (const side of ['player', 'rival']) {
      const hud = screen.getByTestId(`${side}-hp`)
      const icon = hud.querySelector(`[data-usum-status="${status}"]`)!
      expect(icon).toHaveAttribute('src', expect.stringContaining(`estados/${status}.png`))
      expect(icon).toHaveStyle({ width: '25px', height: '10px', top: side === 'player' ? '219px' : '10px' })
      expect(hud.querySelector('.sr-only')).toHaveTextContent(es.battle.status[status as keyof typeof es.battle.status])
    }
  })
})


it.each(['t1', 't2'] as const)('el origen de la bola rival permanece en la mano del entrenador ante distintos encuadres (%s)', field => {
  // La mano sigue al entrenador retrasado de cada escenario (Jose, 16/12/2026).
  const hand = arbolTrainerHand(field)
  expect(hand.x).toBe(field === 't1' ? 351 : 346)
  for (const [x, y] of [[300, 100], [270, 140], [310, 80]]) {
    const offset = usumRivalThrowOffset(x, y, field)
    expect(x + parseFloat(offset['--rival-throw-x' as keyof typeof offset] as string)).toBeCloseTo(hand.x)
    expect(y + parseFloat(offset['--rival-throw-y' as keyof typeof offset] as string)).toBeCloseTo(hand.y)
  }
})
