import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import { emptyFieldState } from '../../../battle/fieldState'
import { realData, realRequest, realTeam, realView } from '../party/partyFixtures'
import { partyMembers } from '../party/partyModel'
import { BattleDescriptions } from '../side/BattleDetailCard'
import { moveOptions } from '../battleModel'
import { UsumPartyScreen } from './UsumPartyScreen'
import { UsumTouchScreen } from './UsumTouchScreen'
import { UsumFieldPanel } from './UsumFieldPanel'
import { UsumSidePanel } from './UsumSidePanel'
import { readFileSync } from 'node:fs'
import { usumTextWidth } from './UsumText'
import { contrastRatio, hexToRgb, inlineArbolTokens, resolveArbolColor } from '../../../test-utils/arbolPalette'
import { UsumIntro } from './UsumIntro'
import { ListHp, PARTY_INK, paintListButton } from './UsumPieces'
import { menuSoundFor } from '../menuSounds'

const view = realView()
const request = realRequest()
const members = partyMembers(request, view, realData, realTeam)
const props = () => ({ mode: 'main' as const, canAct: true, forfeitEnabled: true, moves: moveOptions(request, realData),
  switchBlockedReason: null, onMode: vi.fn(), onChooseMove: vi.fn(), onForfeit: vi.fn(), onRival: vi.fn(),
  members, rivals: members, data: realData, view, names: realData.names })

describe('menús USUM con datos de combate', () => {
  it('el atlas principal ofrece las cuatro acciones con teclado y ratón', async () => {
    const user = userEvent.setup()
    const p = props()
    const { container } = render(<UsumTouchScreen {...p} />)
    const fight = screen.getByRole('button', { name: es.battle.fight })
    fight.focus()
    await user.keyboard('{Enter}')
    expect(p.onMode).toHaveBeenCalledWith('moves')
    await user.click(screen.getByRole('button', { name: es.battle.switchMon }))
    expect(p.onMode).toHaveBeenCalledWith('switch')
    await user.click(screen.getByRole('button', { name: es.battle.rivalTeamAria }))
    expect(p.onRival).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: es.battle.forfeit }))
    expect(p.onForfeit).toHaveBeenCalledOnce()
    expect(container.querySelector('[style*="menu-botones.png"]')).toBeInTheDocument()
    expect(menuSoundFor(fight)).toBe('menu-select')
  })

  it('no roba el foco al terminar la intro y permite llegar a LUCHAR con Tab', async () => {
    const user = userEvent.setup()
    const p = props()
    const { rerender } = render(<UsumTouchScreen {...p} canAct={false} />)
    rerender(<UsumTouchScreen {...p} canAct />)
    const fight = screen.getByRole('button', { name: es.battle.fight })
    expect(fight).not.toHaveFocus()
    for (let i = 0; i < 8 && document.activeElement !== fight; i++) await user.tab()
    expect(fight).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(p.onMode).toHaveBeenCalledWith('moves')
    expect(fight).toHaveClass('usum-fight')
  })

  it('la espera y el cambio forzado no permiten elegir movimientos ni abrir el equipo propio', () => {
    render(<UsumTouchScreen {...props()} canAct={false} />)
    expect(screen.getByRole('button', { name: es.battle.fight })).toBeDisabled()
    expect(screen.getByRole('button', { name: es.battle.switchMon })).toBeDisabled()
  })

  it('el menú de movimientos integra los controles mega/Z y envía el slot del request', async () => {
    const user = userEvent.setup()
    const p = props(), toggle = vi.fn()
    render(<UsumTouchScreen {...p} mode="moves" usumGimmicks={{ mega: true, z: true, selected: 'mega', onToggle: toggle }} />)
    expect(screen.getByRole('button', { name: esArbol.megaEvolution })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: esArbol.megaEvolution }).querySelector('img')).toHaveAttribute('src', expect.stringContaining('/interfaz/megaevolucion.png'))
    const mega = screen.getByRole('button', { name: esArbol.megaEvolution })
    expect(mega.querySelector('.usum-mega-label')).toBeNull()
    expect((mega.querySelector('img') as HTMLImageElement).style.clipPath).toBe('')
    const z = screen.getByRole('button', { name: esArbol.zMove })
    z.focus()
    await user.keyboard('{Enter}')
    expect(toggle).toHaveBeenCalledWith('zmove')
    const move = document.querySelector<HTMLButtonElement>('.bt-move[data-slot="2"]')!
    await user.click(move)
    expect(p.onChooseMove).toHaveBeenCalledWith(2)
    const back = screen.getByRole('button', { name: es.battle.back })
    expect(menuSoundFor(back)).toBe('menu-cancel')
    await user.click(back)
    expect(p.onMode).toHaveBeenCalledWith('main')
  })

  it('reparte la fila: nombre y categoría arriba; píldora de tipo y PP abajo, sin solaparse ni deformarse', () => {
    const { container } = render(<UsumTouchScreen {...props()} data={realData} mode="moves" />)
    const button = container.querySelector('.bt-move')!
    const category = button.querySelector('.usum-move-category') as HTMLElement
    expect(category).toHaveStyle({ width: '30.75px', height: '13.5px', imageRendering: 'pixelated', backgroundSize: '48px 48px' })
    const [name, pp] = [...button.querySelectorAll(':scope > span > canvas[data-usum-font], :scope > canvas[data-usum-font]')] as HTMLCanvasElement[]
    expect(parseFloat(pp.style.width)).toBe(pp.width)
    expect(pp.style.transform).toBe('')
    // Arriba: el nombre (escala uniforme si es largo) acaba antes de la categoría, que no sale del marco visible (x < 170).
    const nameBox = name.parentElement as HTMLElement
    const nameScale = Number(/scale\(([\d.]+)\)/.exec(nameBox.style.transform)?.[1] ?? 1)
    expect(18 + usumTextWidth(name.closest('.bt-move')!.getAttribute('aria-label')!.split(' PP')[0]) * nameScale).toBeLessThanOrEqual(parseFloat(category.style.left))
    expect(parseFloat(category.style.top)).toBeLessThan(20)
    expect(parseFloat(category.style.left) + parseFloat(category.style.width)).toBeLessThanOrEqual(170)
    // Abajo: píldora de tipo redibujada (sin imagen de la ROM) y PP de 62 px dentro del marco.
    const pill = button.querySelector('.usum-type-pill') as HTMLElement
    expect(button.querySelector('img[src*="tipos/"]')).toBeNull()
    expect(parseFloat(pill.style.left) + parseFloat(pill.style.width) + 4).toBeLessThanOrEqual(parseFloat(pp.style.left) + 1)
    expect(parseFloat(pp.style.left) + usumTextWidth('PP 32/32') + 2).toBeLessThanOrEqual(170)
    expect(parseFloat(pill.style.top)).toBeGreaterThanOrEqual(24)
  })

  it('las fichas laterales de objeto y habilidad muestran tinta blanca con contraste AA', async () => {
    const user = userEvent.setup()
    const style = document.createElement('style')
    // jsdom no resuelve var(): se sustituyen los tokens --arbol-* por su valor antes de inyectar.
    style.textContent = inlineArbolTokens(readFileSync('src/ui/battle/side/side.css', 'utf8') + readFileSync('src/ui/battle/usum/usum.css', 'utf8'))
    document.head.append(style)
    try {
      const { container } = render(<UsumSidePanel side="player" title="Tu equipo" members={members} boosts={null} data={realData} opponent={members[0]} chart={realData.dex.typeChart} />)
      const facts = container.querySelector('.usum-side-facts')!
      for (const button of within(facts as HTMLElement).getAllByRole('button')) {
        await user.click(button)
        const detail = container.querySelector('.bt-side-info')!
        // Paleta verde azulada (Jose, 16/12/2026): fondo var(--arbol-deep).
        expect(getComputedStyle(detail).backgroundColor).toBe(hexToRgb(resolveArbolColor('var(--arbol-deep)')))
        expect(getComputedStyle(detail.querySelector('p')!).color).toBe('rgb(255, 255, 255)')
      }
      expect(contrastRatio('#ffffff', resolveArbolColor('var(--arbol-deep)'))).toBeGreaterThanOrEqual(4.5)
    } finally { style.remove() }
  })

  it('el cambio forzado conserva Datos y bloquea volver; un activo o debilitado no puede entrar', async () => {
    const user = userEvent.setup(), choose = vi.fn(), close = vi.fn()
    const team = members.map((m, i) => i === 1 ? { ...m, fainted: true, canSendOut: false, hp: 0 } : m)
    render(<UsumPartyScreen members={team} data={realData} forced enabled onChoose={choose} onClose={close} />)
    expect(screen.queryByRole('button', { name: es.battle.back })).not.toBeInTheDocument()
    const group = screen.getByRole('group', { name: es.battle.party.label })
    const buttons = within(group).getAllByRole('button')
    await user.click(buttons[0])
    expect(screen.getByRole('button', { name: es.battle.party.options.switch })).toBeDisabled()
    await user.click(buttons[1])
    expect(screen.getByRole('button', { name: es.battle.party.options.switch })).toBeDisabled()
    await user.click(buttons[2])
    await user.click(screen.getByRole('button', { name: es.battle.party.options.switch }))
    expect(choose).toHaveBeenCalledWith(team[2].slot)
    fireEvent.keyDown(document.querySelector('.usum-party')!, { key: 'Escape' })
    expect(close).not.toHaveBeenCalled()
  })

  it('atrapado y consulta del rival permiten Datos sin enviar cambios; las descripciones salen del proveedor del Árbol', async () => {
    const user = userEvent.setup(), choose = vi.fn()
    const selected = members.find(m => m.canSendOut)!
    render(<BattleDescriptions.Provider value={{ moves: {}, items: {}, abilities: { [selected.abilityId]: 'Descripción propia de USUM.' } }}>
      <UsumPartyScreen members={members} data={realData} forced={false} enabled onChoose={choose} onClose={vi.fn()} switchBlocked="Atrapado" readOnly={{ label: esArbol.rivalTeam, prompt: esArbol.rivalTeam }} />
    </BattleDescriptions.Provider>)
    expect(screen.queryByRole('button', { name: es.battle.party.options.switch })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: es.battle.party.options.summary }))
    const info = screen.getByRole('button', { name: es.battle.side.showAbility(selected.abilityName) })
    await user.click(info)
    const popup = screen.getByRole('button', { name: /Descripción propia de USUM/ })
    expect(popup).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: /Descripción propia de USUM/ })).not.toBeInTheDocument()
    expect(info).toHaveFocus()
    expect(choose).not.toHaveBeenCalled()
  })

  it('Estado presenta ambos lados y efectos de la vista, incluidos los que exceden dos filas', async () => {
    const user = userEvent.setup(), field = emptyFieldState()
    field.playerActive.boosts = { atk: 2, spe: -1 }
    field.field = [{ id: 'trickroom', turns: 3 }, { id: 'gravity', turns: 2 }, { id: 'wonderroom', turns: 4 }]
    const close = vi.fn()
    render(<UsumFieldPanel view={{ ...view, field }} names={realData.names} members={members} rivals={members} onBack={close} />)
    expect(screen.getByText(es.battle.fieldStatus.boost(es.battle.fieldStatus.statsLong.atk, 2))).toBeInTheDocument()
    expect(document.querySelector('.usum-effects')?.querySelectorAll('button')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: esArbol.rivalTeam }))
    expect(screen.queryByRole('button', { name: es.battle.side.showAbility(members[0].abilityName) })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: es.battle.back }))
    expect(close).toHaveBeenCalledOnce()
  })

  it.each(['loading', 'vs', 'iris', 'enter', 'done'] as const)('la fase %s monta solo su efecto y respeta movimiento reducido', phase => {
    const { container } = render(<UsumIntro phase={phase} trainerId="cintia" trainerName="Cintia" reducedMotion />)
    if (phase === 'done') expect(container).toBeEmptyDOMElement()
    else expect(container.querySelector('.usum-intro')).toHaveAttribute('data-reduced-motion', 'true')
    expect(!!container.querySelector('.usum-poke-iris')).toBe(phase === 'iris' || phase === 'enter')
  })
})


describe('PS y botones del cambio USUM', () => {
  it.each([{ level: 50, hp: 154, max: 154 }, { level: 100, hp: 999, max: 999 }])(
    'separa nivel $level y PS $hp/$max con las medidas reales de UsumText', ({ level, hp, max }) => {
    const { container } = render(<ListHp hp={hp} max={max} level={level} x={0} y={0} />)
    const block = container.querySelector('[data-usum-party-hp]')!
    const texts = block.querySelectorAll('canvas')
    expect(texts).toHaveLength(3)
    for (const text of texts) expect(text).toHaveAttribute('data-usum-color', PARTY_INK)
    const [badge, levelText, hpText] = [...texts]
    const bottom = (text: HTMLCanvasElement) => parseFloat(text.style.top) + parseFloat(text.style.height)
    expect(parseFloat(hpText.style.top) - Math.max(bottom(badge), bottom(levelText))).toBeGreaterThanOrEqual(2)
    expect(parseFloat(levelText.style.width)).toBeGreaterThanOrEqual(usumTextWidth(String(level), 'numeros'))
    expect(parseFloat(hpText.style.width)).toBeGreaterThanOrEqual(usumTextWidth(`${hp}／${max}`, 'numeros'))
    expect(usumTextWidth(`${hp}／${max}`, 'numeros')).toBeLessThanOrEqual(100)
    for (const text of texts) expect(text.style.transform).toBe('')
    const gauge = block.querySelector('[data-usum-party-gauge]') as HTMLElement
    expect(parseFloat(gauge.style.left) + parseFloat(gauge.style.width)).toBe(100)
    expect(parseFloat(gauge.style.top)).toBeGreaterThanOrEqual(parseFloat(texts[2].style.top) + parseFloat(texts[2].style.height))
  })

  it('usa la misma pieza en Cambio y Datos y conserva estado accesible en ambos', async () => {
    const user = userEvent.setup()
    const team = members.map(m => ({ ...m, status: 'par' }))
    const { container } = render(<UsumPartyScreen members={team} data={realData} forced={false} enabled onChoose={vi.fn()} onClose={vi.fn()} />)
    expect(container.querySelector('[data-usum-party-hp]')).toBeInTheDocument()
    expect(screen.getByAltText(es.battle.status.par)).toHaveAttribute('src', expect.stringContaining('estados/par.png'))
    await user.click(screen.getByRole('button', { name: es.battle.party.options.summary }))
    expect(container.querySelectorAll('[data-usum-party-hp]')).toHaveLength(1)
    expect(screen.getByAltText(es.battle.status.par)).toBeInTheDocument()
  })

  it('el centro del botón muestrea solo la última columna y solapa ambos remates', () => {
    const context = { clearRect: vi.fn(), drawImage: vi.fn() }
    const left = new Image(), right = new Image()
    paintListButton(context as unknown as CanvasRenderingContext2D, left, right, 252)
    expect(context.drawImage.mock.calls).toEqual([
      [left, 15, 0, 1, 28, 15, 0, 222, 28],
      [left, 0, 0, 16, 28, 0, 0, 16, 28],
      [right, 0, 0, 16, 28, 236, 0, 16, 28],
    ])
  })

  it('la tinta común supera AA contra el verde claro del menú', () => {
    const luminance = (hex: string) => {
      const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]
    }
    expect((luminance('#6befef') + .05) / (luminance(PARTY_INK) + .05)).toBeGreaterThanOrEqual(4.5)
  })

  it('USUM usa zoom para rasterizar a tamaño final y conserva filtrado suave en los gráficos', () => {
    const css = readFileSync('src/ui/battle/usum/usum.css', 'utf8')
    expect(css).toContain('.bt-root[data-theme="usum"] .bt-ds { transform: none; zoom: var(--k, 1); image-rendering: auto; }')
    expect(css).toContain('.console-stage[data-theme="usum"] > .console-canvas { transform: none; zoom: var(--k, 1); }')
    expect(css).not.toContain('will-change')
    const partyRule = css.match(/stacked"\] \.usum-party \{ left: 0; top: ([\d.]+)px;/)
    expect(partyRule).not.toBeNull()
    expect(Number(partyRule![1]) * 1.25).toBe(244)
    expect(css).toContain('.bt-ds .usum-top img { image-rendering: auto; }')
  })
})


describe('iris USUM de una sola pieza', () => {
  it.each(['iris', 'enter'] as const)('anima un único grupo en %s con centro solidario y sin defs transformados', phase => {
    const css = document.createElement('style')
    css.textContent = readFileSync('src/ui/battle/usum/usum.css', 'utf8')
    document.head.append(css)
    try {
      const { container } = render(<UsumIntro phase={phase} trainerId="cintia" trainerName="Cintia" speed={2} />)
      const iris = container.querySelector('.usum-poke-iris')!
      expect(iris.querySelector('defs, mask, clipPath')).toBeNull()
      expect(iris.querySelectorAll('g')).toHaveLength(1)
      expect(iris.querySelector('g > path')).toHaveAttribute('fill-rule', 'evenodd')
      // Sin suavizado y con coordenadas moderadas: en móvil se veía la costura diagonal del rectángulo exterior (Jose, 03/12/2026).
      expect(iris.querySelector('g > path')).toHaveAttribute('shape-rendering', 'crispEdges')
      expect(Math.max(...(iris.querySelector('g > path')!.getAttribute('d')!.match(/-?\d+(\.\d+)?/g) ?? []).map(n => Math.abs(Number(n))))).toBeLessThanOrEqual(120000)
      expect(iris.querySelector('image, img')).toBeNull() // sin bola en el centro (Jose, 01/12/2026)
      const animated = [...iris.querySelectorAll('*')].filter(el => {
        const animation = getComputedStyle(el).animation
        return animation && animation !== 'none'
      })
      expect(animated).toEqual([iris.querySelector('g')])
      expect(getComputedStyle(animated[0]).animation).toContain(phase === 'iris' ? 'usum-iris-close' : 'usum-iris-open')
    } finally { css.remove() }
  })
})
