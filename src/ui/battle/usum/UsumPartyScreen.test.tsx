import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { es } from '../../../i18n/es'
import { partyMembers } from '../party/partyModel'
import { realData, realRequest, realTeam, realView } from '../party/partyFixtures'
import { BattleDescriptions } from '../side/BattleDetailCard'
import { UsumPartyScreen } from './UsumPartyScreen'
import { usumFitText, usumInkSpan } from './UsumText'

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

async function openSummary() {
  const user = userEvent.setup()
  const team = members.map(m => ({ ...m, name: 'Goodra', gender: 'F' as const, level: 100, hp: 999, maxHp: 999,
    status: 'par', abilityName: 'Hidratación', itemName: 'Gafas Elección', stats: { hp: 999, atk: 999, def: 999, spa: 999, spd: 999, spe: 999 },
    types: [{ id: 'Dragon', label: 'Dragón' }, { id: 'Water', label: 'Agua' }] }))
  const mon = team.find(m => !m.fainted && !m.active) ?? team[0]
  const close = vi.fn(), choose = vi.fn()
  const result = render(<BattleDescriptions.Provider value={{ moves: { [mon.moves[0].id]: 'Ficha movimiento.' }, abilities: { [mon.abilityId]: 'Ficha habilidad.' }, items: { [mon.itemId]: 'Ficha objeto.' } }}>
    <UsumPartyScreen members={team} data={realData} forced enabled onClose={close} onChoose={choose} />
  </BattleDescriptions.Provider>)
  await user.click(screen.getByRole('button', { name: es.battle.party.options.summary }))
  return { ...result, user, mon, team, close, choose }
}

describe('composición de Datos USUM en 320 × 240', () => {
  it('encaja columnas, marcos completos y filas con separación constante', async () => {
    const { container } = await openSummary()
    expect(container.querySelector('img[src*="lista-fondo-datos"]')).toBeNull()
    expect(container.querySelector('img[src*="lista-fondo-cambio"]')).toBeInTheDocument()
    const moves = [...container.querySelectorAll('[data-usum-summary-move]')]
    expect(moves).toHaveLength(4)
    let previousBottom = 2
    for (const move of moves) {
      const r = inside(move)
      expect(r.x).toBe(154)
      expect(r.y - previousBottom).toBe(4)
      previousBottom = r.bottom
      const scaled = move.firstElementChild as HTMLElement
      expect(scaled.style.transform).toBe('scale(.86)')
      const frame = rect(scaled.querySelector('canvas')!)
      // Incluye el bitmap completo y la sombra del marco, después de la escala uniforme.
      expect(r.x + (frame.x + frame.w + 2) * .86).toBeLessThanOrEqual(320)
      expect(r.y + (frame.y + frame.h + 3) * .86).toBeLessThanOrEqual(190)
      const pill = rect(scaled.querySelector('.usum-type-pill')!)
      expect(pill.w * .86).toBeGreaterThan(50)
      expect(pill.bottom * .86).toBeLessThanOrEqual(r.h)
    }
    const stats = [...container.querySelectorAll('[data-usum-summary-stat]')]
    expect(stats).toHaveLength(5)
    stats.forEach((row, i) => {
      const r = inside(row)
      expect(r.y).toBe(85 + i * 20)
      expect(r.right).toBeLessThan(154)
      const [label, value] = row.querySelectorAll('canvas')
      // Incluso 999 deja hueco entre el final del rótulo y el comienzo de las cifras.
      expect(parseFloat(label.style.left) + usumInkSpan(usumFitText(es.battle.fieldStatus.statsLong[(['atk', 'def', 'spa', 'spd', 'spe'] as const)[i]], 'general', 78)).end + 1)
        .toBeLessThan(parseFloat(value.style.left))
    })
    const hp = inside(container.querySelector('[data-usum-party-hp]')!)
    expect(hp.bottom).toBeLessThan(85)
    expect(container.querySelector('[data-usum-status]')).toHaveStyle({ left: '4px', top: '187px' })
    for (const button of container.querySelectorAll('[data-member]')) inside(button)
    const back = screen.getByRole('button', { name: es.battle.back })
    const offset = rect(back.parentElement!)
    const b = rect(back)
    expect(offset.x + b.x).toBeGreaterThanOrEqual(0)
    expect(offset.y + b.bottom).toBeLessThanOrEqual(240)
  })

  it('separa identidad, PS y pie; habilidad y objeto no invaden sus botones de información', async () => {
    const { container, mon } = await openSummary()
    const header = inside(container.querySelector('[data-usum-summary-header]')!)
    expect(header.bottom).toBeLessThan(30)
    const level = container.querySelector('[data-usum-summary-header] > span') as HTMLElement
    expect(level.style.transform).toBe('scale(.8)')
    expect(header.x + rect(level).x + rect(level).w * .8).toBeLessThan(154)
    expect(rect(container.querySelector('[data-usum-summary-header] img')!).right).toBeLessThan(rect(level).x)
    const [name] = container.querySelector('[data-usum-summary-header]')!.querySelectorAll('canvas')
    const gender = container.querySelector('[data-usum-summary-header] img')!
    expect(usumInkSpan(usumFitText(mon.name, 'general', 62)).end).toBeLessThan(rect(gender).x)
    expect(name).toHaveAttribute('data-usum-color', '#303828')
    const facts = [...container.querySelectorAll('[data-usum-summary-fact]')]
    for (const [i, fact] of facts.entries()) {
      const r = inside(fact)
      expect(r.y).toBe(190 + i * 24)
      const button = rect(fact.querySelector('button')!)
      const text = i ? mon.itemName : mon.abilityName
      for (const label of [text, 'Nombre de habilidad u objeto extraordinariamente largo']) {
        expect(24 + usumInkSpan(usumFitText(label, 'general', 202)).end + 1).toBeLessThan(button.x)
      }
      expect(button.right).toBeLessThanOrEqual(r.w)
      expect(button.bottom).toBeLessThanOrEqual(r.h)
    }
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
    expect(close).not.toHaveBeenCalled()
    expect(choose).not.toHaveBeenCalled()
  })
})
