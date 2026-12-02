import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { es } from '../../../i18n/es'
import { partyMembers } from '../party/partyModel'
import { realData, realRequest, realTeam, realView } from '../party/partyFixtures'
import { BattleDescriptions } from '../side/BattleDetailCard'
import { UsumPartyScreen } from './UsumPartyScreen'
import { usumFitText, usumInkSpan, usumTextWidth } from './UsumText'

const members = partyMembers(realRequest(), realView(), realData, realTeam)
const rect = (element: Element) => {
  const style = (element as HTMLElement).style
  const x = parseFloat(style.left), y = parseFloat(style.top)
  const w = parseFloat(style.width), h = parseFloat(style.height)
  return { x, y, w, h, right: x + w, bottom: y + h }
}
const inside = (element: Element) => {
  const r = rect(element)
  expect(r.x).toBeGreaterThanOrEqual(0)
  expect(r.y).toBeGreaterThanOrEqual(0)
  expect(r.right).toBeLessThanOrEqual(320)
  expect(r.bottom).toBeLessThanOrEqual(240)
  return r
}

async function openSummary(with3d = false) {
  const user = userEvent.setup()
  const team = members.map(m => ({ ...m, ...(with3d ? { speciesId: 'garchomp', spriteId: 'garchomp' } : {}), name: 'Goodra', gender: 'F' as const, level: 100, hp: 999, maxHp: 999,
    status: 'par', abilityName: 'Hidratación', itemName: 'Gafas Elección', stats: { hp: 999, atk: 999, def: 999, spa: 999, spd: 999, spe: 999 },
    types: [{ id: 'Dragon', label: 'Dragón' }, { id: 'Water', label: 'Agua' }] }))
  const mon = team.find(m => !m.fainted && !m.active) ?? team[0]
  const close = vi.fn(), choose = vi.fn()
  const result = render(<BattleDescriptions.Provider value={{ moves: { [mon.moves[0].id]: 'Ficha movimiento.' }, abilities: { [mon.abilityId]: 'Ficha habilidad. Cura los problemas de estado si está lloviendo al terminar el turno.' }, items: { [mon.itemId]: 'Ficha objeto. Aumenta la potencia de los ataques especiales, pero solo permite usar un movimiento.' } }}>
    <UsumPartyScreen members={team} data={{ ...realData, dex: { ...realData.dex, spriteMode: 'arbol' } }} forced enabled onClose={close} onChoose={choose} />
  </BattleDescriptions.Provider>)
  await user.click(screen.getByRole('button', { name: es.battle.party.options.summary }))
  return { ...result, user, mon, team, close, choose }
}

describe('Datos USUM repartido en dos pantallas', () => {
  it('encaja movimientos completos y sus fichas en la táctil', async () => {
    const { container, mon } = await openSummary()
    const moves = [...container.querySelectorAll('[data-usum-summary-move]')]
    expect(moves).toHaveLength(4)
    let previousBottom = 0
    for (const [i, move] of moves.entries()) {
      const r = inside(move)
      expect(r.y - previousBottom).toBe(3)
      previousBottom = r.bottom
      const frame = rect(move.querySelector('canvas')!)
      expect(r.x + (frame.x + frame.w + 2) * 1.43).toBeLessThanOrEqual(320)
      expect(r.h).toBe(56)
      expect(r.bottom + 3).toBeLessThanOrEqual(240)
      expect(within(move as HTMLElement).getByRole('button', { name: `${es.battle.side.showMove(mon.moves[i].name)} (i)` })).toBeInTheDocument()
      expect(move.textContent).toContain(`PP ${mon.moves[i].pp}/${mon.moves[i].maxPp}`)
      const button = move.querySelector('button')!
      expect(6 + usumInkSpan(usumFitText(mon.moves[i].name, 'general', 174)).end).toBeLessThan(184)
      expect(rect(button).right).toBeLessThan(rect(move.querySelectorAll('button')[1]).x)
      const category = move.querySelector('.usum-move-category')!
      if (mon.moves[i].category) {
        const c = rect(category)
        const pill = rect(move.querySelector('.usum-type-pill')!)
        expect(c).toMatchObject({ w: 41, h: 18 }) // placa del atlas a tamaño nativo: más grande y nítida (Jose, 02/12/2026)
        expect(c.y + c.h / 2).toBe(pill.y + pill.h / 2)
        expect(c.x).toBeGreaterThan(76 + usumInkSpan(usumFitText(`PP ${mon.moves[i].pp}/${mon.moves[i].maxPp}`, 'general', 100)).end)
        expect(rect(button).x + c.right).toBeLessThan(rect(move.querySelectorAll('button')[1]).x)
        expect(c.bottom).toBeLessThan(56)
        expect(category).toHaveStyle({ imageRendering: 'pixelated' })
      }
    }
    expect(container.querySelectorAll('[data-usum-summary-fact]')).toHaveLength(0)
    for (const button of container.querySelectorAll('[data-member]')) inside(button)
  })

  it('coloca identidad, sprite, PS, estado y cinco estadísticas arriba sin solaparse', async () => {
    const { container, mon } = await openSummary()
    const top = container.querySelector('[data-usum-summary-top]')!
    expect(rect(top)).toMatchObject({ x: 0, y: 0, w: 400, h: 240 })
    expect(within(top as HTMLElement).getByRole('img', { name: mon.name })).toBeInTheDocument()
    expect(top.querySelectorAll('.usum-type-pill')).toHaveLength(2)
    expect(top.querySelector('[data-usum-summary-header] [data-usum-status]')).toHaveAttribute('data-usum-status', 'par')
    const header = top.querySelector('[data-usum-summary-header]')!
    // El género es el glifo de la fuente de números, en rosa, justo tras el nombre.
    const gender = header.querySelector('canvas[data-usum-color="#ff7ad0"]')!
    expect(rect(gender).x).toBe(usumTextWidth(mon.name) + 5 - 1) // el lienzo empieza 1 px antes por el contorno
    // Centrado con la tinta del nombre: la fuente de números la tiene 2,5 px más alta en su celda.
    const nameCanvas = header.querySelector('canvas[data-usum-font="general"]')!
    expect(rect(gender).y - rect(nameCanvas).y).toBe(4.5)
    expect(header.textContent).not.toContain('·')
    expect(header.textContent).toContain('Nv. 100')
    expect(top.querySelector('img[src*="lista-fondo-datos"]')).toBeInTheDocument()
    const panels = [...top.querySelectorAll('[data-usum-summary-panel]')]
    expect(panels).toHaveLength(3)
    for (const panel of panels) {
      const r = rect(panel)
      expect(panel).toHaveClass('usum-summary-plate')
      expect(r.right).toBeLessThanOrEqual(400)
      expect(r.bottom).toBeLessThanOrEqual(240)
    }
    expect(rect(panels[0]).right).toBeLessThan(rect(panels[1]).x)
    expect(rect(panels[1]).bottom).toBeLessThanOrEqual(rect(panels[2]).y)
    const vitals = rect(top.querySelector('[data-usum-summary-vitals]')!)
    expect(vitals).toMatchObject({ x: 188, w: 200, right: 388 })
    const gauge = top.querySelector('[data-usum-summary-gauge]') as HTMLElement
    expect(rect(gauge).w * Number(gauge.style.transform.match(/scale\(([^,]+)/)![1])).toBeCloseTo(200)
    expect(rect(gauge).x).toBe(0)
    expect(top.querySelector('[data-usum-party-hp]')).toHaveAttribute('aria-label', '999/999')
    expect(top.querySelector('[data-testid="usum-hp-fill"]')).toBeInTheDocument()
    const stats = [...top.querySelectorAll('[data-usum-summary-stat]')]
    expect(stats).toHaveLength(5)
    const sprite = rect(top.querySelector('[data-usum-summary-sprite]')!)
    for (const [i, stat] of stats.entries()) {
      const r = rect(stat)
      expect(r.x).toBeGreaterThan(sprite.right)
      expect(r.y).toBe(78 + i * 17)
      expect(r.right).toBeLessThanOrEqual(400)
      expect(r.bottom).toBeLessThanOrEqual(164)
      const label = es.battle.fieldStatus.statsLong[(['atk', 'def', 'spa', 'spd', 'spe'] as const)[i]]
      expect(usumInkSpan(usumFitText(label, 'general', 150)).end).toBeLessThan(200 - usumInkSpan('999').end)
    }
    expect(top.textContent).toContain(mon.name)
    expect(top.textContent).toContain(mon.abilityName)
    expect(top.textContent).toContain(mon.itemName)
    const facts = [...top.querySelectorAll('[data-usum-summary-top-fact]')]
    const scales = facts.map(fact => (fact.querySelector('[data-usum-summary-description] > span') as HTMLElement).style.zoom)
    expect(scales[0]).toBe(scales[1])
    expect(rect(facts[0]).bottom).toBe(rect(facts[1]).y)
    expect(facts[0].textContent).toContain('Habilidad')
    expect(facts[1].textContent).toContain('Objeto')
    expect(facts[1].querySelector('img')?.getAttribute('src')).toContain(mon.itemId) // dibujo real del objeto
    for (const fact of facts) {
      expect(rect(fact).bottom).toBeLessThanOrEqual(240)
      expect(fact.tagName).toBe('BUTTON')
      const description = fact.querySelector('[data-usum-summary-description]')!
      expect(description.querySelectorAll('canvas').length).toBeGreaterThanOrEqual(1)
      expect(description.querySelectorAll('canvas').length).toBeLessThanOrEqual(2)
      expect(rect(description)).toMatchObject({ x: 90, y: 12, w: 278, h: 24 })
      expect(rect(description).x).toBe(rect(fact.querySelector('[data-usum-summary-fact-value]')!).x)
      for (const line of description.querySelectorAll('canvas')) {
        expect((rect(line).y + 22) * Number(scales[0])).toBeLessThanOrEqual(24)
      }
      expect(fact.textContent).not.toContain('…')
    }
  })

  it('usa el frontal 3D y recurre al GIF si falla', async () => {
    const { container, mon, user, team, unmount } = await openSummary(true)
    const top = container.querySelector('[data-usum-summary-top]')!
    const sprite = within(top as HTMLElement).getByRole('img', { name: mon.name })
    expect(sprite.getAttribute('src')).toContain('/sprites/arbol3d/')
    fireEvent.error(sprite)
    expect(sprite.getAttribute('src')).toContain('.gif')
    expect(sprite).toHaveStyle({ imageRendering: 'pixelated' })
    Object.defineProperties(sprite, { naturalWidth: { configurable: true, value: 32 }, naturalHeight: { configurable: true, value: 40 } })
    fireEvent.load(sprite)
    expect(sprite).toHaveStyle({ width: '96px', height: '120px', left: '37px', bottom: '10px' })
    const group = screen.getByRole('group', { name: es.battle.party.label })
    await user.click(within(group).getAllByRole('button').at(-1)!)
    expect(container.querySelector('[data-usum-summary-top]')).toHaveAttribute('aria-label', `Datos: ${team.at(-1)!.name}`)
    unmount()
    expect(screen.queryByLabelText(/^Datos:/)).not.toBeInTheDocument()
  })

  it('permite salir con Escape desde una ficha de la pantalla superior', async () => {
    const { user, mon, container, close } = await openSummary()
    const trigger = screen.getByRole('button', { name: es.battle.side.showAbility(mon.abilityName) })
    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(trigger).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(container.querySelector('[data-usum-summary-top]')).toBeNull()
    expect(close).not.toHaveBeenCalled()
  })

  it('conserva selección, fichas, foco y vuelta al cambio forzado sin cancelarlo', async () => {
    const { user, mon, close, choose, team } = await openSummary()
    for (const [label, content] of [
      [es.battle.side.showMove(mon.moves[0].name), 'Ficha movimiento.'],
      [es.battle.side.showAbility(mon.abilityName), 'Ficha habilidad.'],
      [es.battle.side.showItem(mon.itemName), 'Ficha objeto.'],
    ]) {
      const trigger = screen.getByRole('button', { name: label })
      await user.click(trigger)
      expect(screen.getByRole('button', { name: new RegExp(content) })).toHaveFocus()
      await user.keyboard('{Escape}')
      expect(trigger).toHaveFocus()
    }
    const group = screen.getByRole('group', { name: es.battle.party.label })
    const last = within(group).getAllByRole('button').at(-1)!
    await user.click(last)
    expect(last).toHaveAttribute('aria-pressed', 'true')
    expect(last).toHaveAttribute('data-member', String(team.at(-1)!.slot))
    await user.click(screen.getByRole('button', { name: es.battle.back }))
    expect(screen.getByRole('button', { name: es.battle.party.options.summary })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: es.battle.back })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/^Datos:/)).not.toBeInTheDocument()
    expect(close).not.toHaveBeenCalled()
    expect(choose).not.toHaveBeenCalled()
  })
})
