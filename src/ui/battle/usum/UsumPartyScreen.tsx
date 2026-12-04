import { useEffect, useRef, useState, type ComponentProps } from 'react'
import type { PartyScreen } from '../party/PartyScreen'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import { memberHpText, type PartyMove } from '../party/partyModel'
import { UsumText } from './UsumText'
import { BackButton, box, categoryIconStyle, InfoButton, InfoPopup, ListButton, ListHp, StatusPiece, MoveFrame, Piece, TYPE_COLORS, TypePiece, useUsumDescriptions } from './UsumPieces'
import { UsumIcon } from './UsumIcon'
import { UsumSummaryTop } from './UsumSummaryTop'

type Props = ComponentProps<typeof PartyScreen>
/** Cambio conserva el campo; Datos reparte información y movimientos entre ambas pantallas. */
export function UsumPartyScreen({ members, data, forced, enabled, onChoose, onClose, onRival, readOnly, switchBlocked }: Props) {
  const [slot, setSlot] = useState(members.find(m => !m.fainted && !m.active)?.slot ?? members[0]?.slot)
  const [detail, setDetail] = useState(false)
  const [popup, setPopup] = useState(null as { title: string; subtitle?: string; text: string } | null)
  const root = useRef(null as HTMLElement | null)
  const descriptions = useUsumDescriptions()
  const mon = members.find(m => m.slot === slot) ?? members[0]
  useEffect(() => { (root.current?.querySelector('[data-member][aria-pressed="true"]') as HTMLButtonElement | null)?.focus() }, [detail])
  if (!mon) return null
  const showMove = (move: PartyMove) => setPopup({ title: move.name,
    subtitle: esArbol.moveStats(move.categoryLabel, String(move.power), String(move.accuracy)), text: descriptions.moves[move.id] ?? esArbol.noDescription })
  const blocked = !enabled || !!switchBlocked || !mon.canSendOut || !!readOnly
  return <>
    {detail && <UsumSummaryTop mon={mon} data={data} onBack={() => setDetail(false)} onShowFact={setPopup} />}
    <section ref={root} className="usum-party usum-touch" aria-label={readOnly?.label ?? es.battle.party.label} onKeyDown={event => {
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
      {mon.moves.map((move, i) => <div key={i} data-usum-summary-move style={box(48, 3 + 59 * i, 264, 56)}>
        <span className="sr-only">{move.name}, {move.typeLabel}, {move.categoryLabel}, PP {move.pp ?? '—'}/{move.maxPp ?? '—'}</span>
        <span aria-hidden="true" style={{ ...box(0, 0, 182, 48), transform: 'scale(1.43, 1.16)', transformOrigin: '0 0' }}>
          <MoveFrame color={TYPE_COLORS[move.typeName ?? 'Normal'] ?? TYPE_COLORS.Normal} />
        </span>
        <button type="button" className="usum-control" style={box(8, 0, 224, 56)} aria-label={es.battle.side.showMove(move.name)} onClick={() => showMove(move)}>
          {/* Contenido metido 16 px en el marco (Jose, 02/12/2026: el nombre rozaba la punta izquierda) y categoría a 48 × 16. */}
          <UsumText text={move.name} x={22} y={2} maxWidth={170} />
          <TypePiece type={move.typeName} x={22} y={30} width={58} />
          <UsumText text={`PP ${move.pp ?? '—'}/${move.maxPp ?? '—'}`} x={90} y={30} maxWidth={80} />
          {move.category && <span className="usum-move-category" aria-label={move.categoryLabel ?? move.category} style={categoryIconStyle(move.category, 178, 31, 41)} />}
        </button>
        <InfoButton x={236} y={28} label={`${es.battle.side.showMove(move.name)} (i)`} onClick={() => showMove(move)} />
      </div>)}
    </>}
    {/* En el mismo sitio en la lista y en Datos (Jose, 03/12/2026: en Datos se movía 4 px). */}
    {(detail || !forced) && <BackButton onBack={() => detail ? setDetail(false) : onClose()} />}
    {popup && <InfoPopup {...popup} onClose={() => setPopup(null)} />}
    <span className="sr-only">{mon.name} {memberHpText(mon)}</span>
  </section>
  </>
}
