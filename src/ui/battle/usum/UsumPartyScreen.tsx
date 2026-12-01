import { useEffect, useRef, useState, type ComponentProps } from 'react'
import type { PartyScreen } from '../party/PartyScreen'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import { memberHpText } from '../party/partyModel'
import { UsumText } from './UsumText'
import { asset, BackButton, box, InfoButton, InfoPopup, ListButton, ListHp, MoveFrame, Piece, TYPE_COLORS, TypePiece, useUsumDescriptions } from './UsumPieces'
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
    <Piece name={detail ? 'lista-fondo-datos' : 'lista-fondo-cambio'} x={detail ? -96 : 0} y={0} w={detail ? 512 : 320} h={240} />
    <div role="group" aria-label={readOnly?.label ?? es.battle.party.label}>
      {members.map((m, i) => <button key={m.slot} data-member={m.slot} type="button" className="usum-control" style={box(0, 3 + i * 32, 42, 32)} aria-label={es.battle.party.memberAria(m.name, es.battle.party.levelShort(m.level), memberHpText(m), m.fainted ? es.battle.party.fainted : '')} aria-pressed={m.slot === mon.slot} onClick={() => { setSlot(m.slot); setPopup(null) }}>
        {m.slot === mon.slot && <span style={{ ...box(-2, -7, 44, 44), borderRadius: '50%', background: 'linear-gradient(#8cf04a,#22d8c8)', boxShadow: 'inset 0 0 0 2px #fff, 2px 2px #0006' }} />}
        <UsumIcon spriteId={m.spriteId} x={0} y={0} fainted={m.fainted} />
      </button>)}
    </div>
    <UsumText text={mon.name} x={46} y={3} maxWidth={98} />
    {mon.gender && <Piece name={mon.gender === 'M' ? 'sexo-m' : 'sexo-f'} x={146} y={7} w={12} h={12} />}
    {mon.types.map((type, i) => <TypePiece key={type.id} type={type.id} x={45 + i * 47} y={24} />)}
    {!detail ? <>
      <UsumText text="l" x={212} y={7} font="numeros" color="#e3c549" />
      <UsumText text={String(mon.level)} x={222} y={6} font="numeros" color="#303828" />
      <ListHp hp={mon.hp} max={mon.maxHp} percentOnly={mon.hpPercentOnly} x={226} y={20} numbers="left" />
      {mon.moves.map((move, i) => <div key={i}>
        <TypePiece type={move.typeName} x={45} y={47 + 20 * i} />
        <UsumText text={move.name} x={97} y={47 + 20 * i} color="#303828" outline={null} maxWidth={216} />
      </div>)}
      <Piece name="objeto" x={78} y={127} w={20} h={20} />
      <UsumText text={mon.itemName} x={97} y={127} color="#303828" outline={null} maxWidth={216} />
      {mon.status && <UsumText text={es.battle.status[mon.status as keyof typeof es.battle.status] ?? mon.status} x={57} y={147} color="#303828" outline={null} />}
      {!readOnly && <ListButton x={57} y={167} w={252} label={es.battle.party.options.switch} disabled={blocked} onClick={() => { if (!blocked) onChoose(mon.slot) }} />}
      <ListButton x={57} y={199} w={124} label={es.battle.party.options.summary} onClick={() => setDetail(true)} />
      {!forced && <ListButton x={185} y={199} w={124} label={es.battle.party.options.cancel} onClick={onClose} />}
      {forced && onRival && <ListButton x={185} y={199} w={124} label={es.battle.rivalTeam} onClick={onRival} />}
      <span className="sr-only" role="status">{readOnly?.prompt ?? (forced ? es.battle.party.forcedPrompt : es.battle.party.choosePrompt)} {switchBlocked}</span>
    </> : <>
      <UsumText text="l" x={62} y={46} font="numeros" color="#e3c549" />
      <UsumText text={String(mon.level)} x={72} y={45} font="numeros" color="#303828" />
      <ListHp hp={mon.hp} max={mon.maxHp} percentOnly={mon.hpPercentOnly} x={46} y={59} />
      {(['atk', 'def', 'spa', 'spd', 'spe'] as const).map((stat, i) => <div key={stat}>
        <UsumText text={es.battle.fieldStatus.statsLong[stat]} x={46} y={80 + i * 20} color="#303828" outline={null} maxWidth={82} />
        <UsumText text={String(mon.stats[stat])} x={146} y={80 + i * 20} color="#303828" outline={null} align="right" />
      </div>)}
      {mon.moves.map((move, i) => <button key={i} type="button" className="usum-control" style={box(163, 3 + 48 * i, 180, 48)} aria-label={es.battle.side.showMove(move.name)} onClick={() => setPopup({ title: move.name, text: descriptions.moves[move.id] ?? esArbol.noDescription })}>
        <MoveFrame color={TYPE_COLORS[move.typeName ?? 'Normal'] ?? TYPE_COLORS.Normal} />
        <UsumText text={move.name} x={15} y={4} maxWidth={140} />
        <TypePiece type={move.typeName} x={13} y={24} />
      </button>)}
      <UsumText text={mon.abilityName} x={158} y={197} color="#303828" outline={null} maxWidth={138} />
      <Piece name="objeto" x={140} y={217} w={20} h={20} />
      <UsumText text={mon.itemName} x={158} y={217} color="#303828" outline={null} maxWidth={138} />
      <InfoButton x={298} y={195} label={es.battle.side.showAbility(mon.abilityName)} onClick={() => setPopup({ title: mon.abilityName, text: descriptions.abilities[mon.abilityId] ?? esArbol.noDescription })} />
      <InfoButton x={298} y={215} label={es.battle.side.showItem(mon.itemName)} onClick={() => setPopup({ title: mon.itemName, text: descriptions.items[mon.itemId] ?? esArbol.noDescription })} />
    </>}
    {(detail || !forced) && <BackButton onBack={() => detail ? setDetail(false) : onClose()} />}
    {popup && <InfoPopup {...popup} onClose={() => setPopup(null)} />}
    <span className="sr-only">{mon.name} {memberHpText(mon)}</span>
    {/* No hay experiencia en el Árbol: no se inventa una barra con un porcentaje de la maqueta. */}
    <span aria-hidden="true" style={{ ...box(46, 184, detail ? 98 : 0, 4), background: detail ? `url(${asset('interfaz/lista-exp-marco')}) 0 0 / 100% 100%` : undefined }} />
  </section>
}
