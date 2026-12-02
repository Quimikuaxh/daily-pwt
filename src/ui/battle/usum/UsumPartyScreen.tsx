import { useEffect, useRef, useState, type ComponentProps } from 'react'
import type { PartyScreen } from '../party/PartyScreen'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import { memberHpText } from '../party/partyModel'
import { UsumText } from './UsumText'
import { BackButton, box, InfoButton, InfoPopup, ListButton, ListHp, PARTY_INK, StatusPiece, MoveFrame, Piece, TYPE_COLORS, TypePiece, useUsumDescriptions } from './UsumPieces'
import { UsumIcon } from './UsumIcon'

type Props = ComponentProps<typeof PartyScreen>
/** Cambio y Datos ocupan solo la pantalla inferior de 3DS; el campo permanece visible sobre ella. */
export function UsumPartyScreen({ members, forced, enabled, onChoose, onClose, onRival, readOnly, switchBlocked }: Props) {
  const [slot, setSlot] = useState(members.find(m => !m.fainted && !m.active)?.slot ?? members[0]?.slot)
  const [detail, setDetail] = useState(false)
  const [popup, setPopup] = useState(null as { title: string; text: string } | null)
  const root = useRef(null as HTMLElement | null)
  const descriptions = useUsumDescriptions()
  const mon = members.find(m => m.slot === slot) ?? members[0]
  useEffect(() => { (root.current?.querySelector('[data-member]') as HTMLButtonElement | null)?.focus() }, [])
  if (!mon) return null
  const blocked = !enabled || !!switchBlocked || !mon.canSendOut || !!readOnly
  return <section ref={root} className="usum-party usum-touch" aria-label={readOnly?.label ?? es.battle.party.label} onKeyDown={event => {
    if (event.key !== 'Escape' || popup) return
    event.preventDefault()
    if (detail) setDetail(false)
    else if (!forced) onClose()
  }}>
    <Piece name="lista-fondo-cambio" x={0} y={0} w={320} h={240} />
    {detail && <div data-usum-summary style={box(30, 0, 290, 240)}>
      <span style={{ ...box(0, 0, 290, 240), background: '#efffcddd' }} />
    </div>}
    <div role="group" aria-label={readOnly?.label ?? es.battle.party.label}>
      {members.map((m, i) => <button key={m.slot} data-member={m.slot} type="button" className="usum-control" style={detail ? box(2, 6 + i * 30, 26, 26) : box(0, 3 + i * 32, 42, 32)} aria-label={es.battle.party.memberAria(m.name, es.battle.party.levelShort(m.level), memberHpText(m), m.fainted ? es.battle.party.fainted : '')} aria-pressed={m.slot === mon.slot} onClick={() => { setSlot(m.slot); setPopup(null) }}>
        <span style={detail ? { ...box(0, 0, 40, 40), transform: 'scale(.65)', transformOrigin: '0 0' } : undefined}>
          {m.slot === mon.slot && <span style={{ ...box(-2, -7, 44, 44), borderRadius: '50%', background: 'linear-gradient(#8cf04a,#22d8c8)', boxShadow: 'inset 0 0 0 2px #fff, 2px 2px #0006' }} />}
          <UsumIcon spriteId={m.spriteId} x={0} y={0} fainted={m.fainted} />
        </span>
      </button>)}
    </div>
    {!detail ? <>
      <UsumText text={mon.name} x={46} y={3} maxWidth={98} />
      {mon.gender && <Piece name={mon.gender === 'M' ? 'sexo-m' : 'sexo-f'} x={146} y={7} w={12} h={12} />}
      {mon.types.map((type, i) => <TypePiece key={type.id} type={type.id} x={45 + i * 53} y={24} />)}
      <ListHp hp={mon.hp} max={mon.maxHp} percentOnly={mon.hpPercentOnly} level={mon.level} x={216} y={3} />
      {mon.moves.map((move, i) => <div key={i}>
        <TypePiece type={move.typeName} x={45} y={47 + 20 * i} />
        <UsumText text={move.name} x={97} y={47 + 20 * i} color="#303828" outline={null} maxWidth={216} />
      </div>)}
      <Piece name="objeto" x={78} y={127} w={20} h={20} />
      <UsumText text={mon.itemName} x={97} y={127} color="#303828" outline={null} maxWidth={216} />
      <StatusPiece status={mon.status} x={57} y={147} />
      {!readOnly && <ListButton x={57} y={167} w={252} label={es.battle.party.options.switch} disabled={blocked} onClick={() => { if (!blocked) onChoose(mon.slot) }} />}
      <ListButton x={57} y={199} w={124} label={es.battle.party.options.summary} onClick={() => setDetail(true)} />
      {!forced && <ListButton x={185} y={199} w={124} label={es.battle.party.options.cancel} onClick={onClose} />}
      {forced && onRival && <ListButton x={185} y={199} w={124} label={es.battle.rivalTeam} onClick={onRival} />}
      <span className="sr-only" role="status">{readOnly?.prompt ?? (forced ? es.battle.party.forcedPrompt : es.battle.party.choosePrompt)} {switchBlocked}</span>
    </> : <>
      {/* Tres columnas con huecos fijos: selector, resumen y movimientos. El pie reserva el ancho completo para los textos largos. */}
      <div data-usum-summary-header style={box(34, 6, 112, 20)}>
        <UsumText text={mon.name} x={0} y={0} color={PARTY_INK} outline={null} maxWidth={62} />
        {mon.gender && <Piece name={mon.gender === 'M' ? 'sexo-m' : 'sexo-f'} x={64} y={4} w={10} h={10} />}
        <span style={{ ...box(78, 3, 42, 16), transform: 'scale(.8)', transformOrigin: '0 0' }}>
          <UsumText text={`l${mon.level}`} x={0} y={0} font="numeros" color={PARTY_INK} outline={null} />
        </span>
      </div>
      {mon.types.map((type, i) => <TypePiece key={type.id} type={type.id} x={34 + i * 53} y={30} />)}
      <ListHp hp={mon.hp} max={mon.maxHp} percentOnly={mon.hpPercentOnly} level={mon.level} x={36} y={57} showLevel={false} />
      <StatusPiece status={mon.status} x={4} y={187} compact />
      {(['atk', 'def', 'spa', 'spd', 'spe'] as const).map((stat, i) => <div data-usum-summary-stat key={stat} style={box(34, 85 + i * 20, 110, 20)}>
        <UsumText text={es.battle.fieldStatus.statsLong[stat]} x={0} y={0} color={PARTY_INK} outline={null} maxWidth={78} />
        <UsumText text={String(mon.stats[stat])} x={110} y={0} color={PARTY_INK} outline={null} align="right" />
      </div>)}
      {mon.moves.map((move, i) => <button key={i} data-usum-summary-move type="button" className="usum-control" style={box(154, 6 + 46 * i, 158, 42)} aria-label={es.battle.side.showMove(move.name)} onClick={() => setPopup({ title: move.name, text: descriptions.moves[move.id] ?? esArbol.noDescription })}>
        <span style={{ ...box(0, 0, 180, 48), transform: 'scale(.86)', transformOrigin: '0 0' }}>
          <MoveFrame color={TYPE_COLORS[move.typeName ?? 'Normal'] ?? TYPE_COLORS.Normal} />
          <UsumText text={move.name} x={15} y={3} maxWidth={154} />
          <TypePiece type={move.typeName} x={13} y={24} width={68} />
        </span>
      </button>)}
      {([
        { kind: 'ability', name: mon.abilityName, label: es.battle.side.showAbility(mon.abilityName), description: descriptions.abilities[mon.abilityId] },
        { kind: 'item', name: mon.itemName, label: es.battle.side.showItem(mon.itemName), description: descriptions.items[mon.itemId] },
      ] as const).map((fact, i) => <div data-usum-summary-fact={fact.kind} key={fact.kind} style={box(54, 190 + i * 24, 258, 24)}>
        {fact.kind === 'item' && <Piece name="objeto" x={0} y={2} w={20} h={20} />}
        <UsumText text={fact.name} x={24} y={2} color={PARTY_INK} outline={null} maxWidth={202} />
        <InfoButton x={234} y={0} label={fact.label} onClick={() => setPopup({ title: fact.name, text: fact.description ?? esArbol.noDescription })} />
      </div>)}
    </>}
    {(detail || !forced) && <div style={detail ? box(4, -3) : undefined}><BackButton onBack={() => detail ? setDetail(false) : onClose()} /></div>}
    {popup && <InfoPopup {...popup} onClose={() => setPopup(null)} />}
    <span className="sr-only">{mon.name} {memberHpText(mon)}</span>
  </section>
}
