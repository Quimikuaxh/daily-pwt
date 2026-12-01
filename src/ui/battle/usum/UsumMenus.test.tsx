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
import { UsumIntro } from './UsumIntro'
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
