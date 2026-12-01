import { useState } from 'react'
import type { BattleView } from '../../../battle/protocol'
import { BOOST_IDS, emptyActive } from '../../../battle/fieldState'
import type { NamesEs } from '../../../core/types'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import { effectLabel } from '../fieldText'
import type { PartyMember } from '../party/partyModel'
import { UsumText } from './UsumText'
import { asset, BackButton, box, InfoButton, InfoPopup, HpGauge, Piece, TypePiece, useUsumDescriptions } from './UsumPieces'
import { UsumIcon } from './UsumIcon'

/** Estado presentado, no la petición adelantada del simulador. Los efectos se desplazan sin perder los que exceden el hueco. */
export function UsumFieldPanel({ view, names, members, rivals, onBack }: { view: BattleView; names: NamesEs; members: PartyMember[]; rivals: PartyMember[]; onBack: () => void }) {
  const [side, setSide] = useState('player' as 'player' | 'rival')
  const [popup, setPopup] = useState(null as { title: string; text: string } | null)
  const mon = (side === 'player' ? members : rivals).find(m => m.active)
  const active = view.field?.[side === 'player' ? 'playerActive' : 'rivalActive'] ?? emptyActive()
  const descriptions = useUsumDescriptions()
  const effects = [...(view.weather ? [{ id: view.weather, turns: view.weatherTurns ?? null }] : []), ...(view.field?.field ?? []), ...(view.field?.[side] ?? []), ...active.effects]
  return <div className="usum-status" role="region" aria-label={es.battle.fieldStatus.title}>
    <Piece name={side === 'player' ? 'estado-fondo-propio' : 'estado-fondo-rival'} x={0} y={0} w={320} h={240} />
    <div style={{ ...box(-20, -20, 360, 280), opacity: .5, background: side === 'player' ? 'linear-gradient(#1bc0ea,#26deb0)' : 'linear-gradient(#ea551b,#dd7c25)', maskImage: `url(${asset('interfaz/estado-dibujo')})`, maskSize: '360px 280px' }} />
    {mon && <>
      <UsumIcon spriteId={mon.spriteId} x={3} y={13} mirror={side === 'player'} />
      <Piece name="ps-jugador" x={52} y={9} w={120} h={26} />
      <UsumText text={mon.name} x={53} y={-2} font="combate" maxWidth={80} />
      <HpGauge percent={mon.hpPercent} x={54} y={14} />
      {!mon.hpPercentOnly && <UsumText text={`${mon.hp}／${mon.maxHp}`} x={62} y={24} font="numeros" />}
      <UsumText text={String(mon.level)} x={152} y={1} font="numeros" />
      <UsumText text="l" x={141} y={2} font="numeros" color="#e3c549" />
      {mon.gender && <UsumText text={mon.gender} x={132} y={1} font="numeros" color={mon.gender === 'M' ? '#4a9cff' : '#ff7ad0'} />}
      <span className="sr-only">{mon.name} {mon.hpPercentOnly ? `${mon.hpPercent}%` : `${mon.hp}/${mon.maxHp}`}</span>
      {mon.types.map((t, i) => <TypePiece key={t.id} type={t.id} x={177 + 51 * i} y={24} />)}
    </>}
    {BOOST_IDS.map((id, i) => {
      const x = i <= 4 ? 4 : 150, y = 46 + (i <= 4 ? i : i - 5) * 20
      const stage = active.boosts[id] ?? 0
      const cx = i <= 4 ? 112 : 278
      return <div key={id}>
        <UsumText text={es.battle.fieldStatus.statsLong[id]} x={x} y={y} maxWidth={i <= 4 ? 72 : 80} />
        <span className="sr-only">{es.battle.fieldStatus.boost(es.battle.fieldStatus.statsLong[id], stage)}</span>
        <Piece name="estado-puntos" x={cx - 64} y={y + 7} w={64} h={8} />
        <Piece name="estado-puntos" x={cx} y={y + 7} w={64} h={8} style={{ transform: 'scaleX(-1)' }} />
        {[-30, -18, -6, 6, 18, 30].slice(0, Math.abs(stage)).map(dx => <Piece key={dx} name={stage > 0 ? 'estado-sube' : 'estado-baja'} x={cx + dx - 6} y={y + 5} w={12} h={12} />)}
      </div>
    })}
    {side === 'player' && mon && <>
      <UsumText text={mon.abilityName} x={150} y={86} maxWidth={132} />
      <InfoButton x={288} y={84} label={es.battle.side.showAbility(mon.abilityName)} onClick={() => setPopup({ title: mon.abilityName, text: descriptions.abilities[mon.abilityId] ?? esArbol.noDescription })} />
      <UsumText text={mon.itemName} x={150} y={110} maxWidth={132} />
      <InfoButton x={288} y={108} label={es.battle.side.showItem(mon.itemName)} onClick={() => setPopup({ title: mon.itemName, text: descriptions.items[mon.itemId] ?? esArbol.noDescription })} />
    </>}
    <div className="usum-effects" style={{ ...box(48, 150, 224, 52), overflowY: 'auto' }}>
      {effects.map((effect, i) => {
        const title = (es.battle.weather as Record<string, string>)[effect.id] ?? effectLabel(effect, names)
        const text = `${title}${effect.turns === null ? '' : `. ${es.battle.weatherTurnsLeft(effect.turns)}`}`
        return <button key={`${effect.id}-${i}`} type="button" className="usum-control" style={{ ...box(0, i * 22, 222, 22) }} aria-label={text} onClick={() => setPopup({ title, text: descriptions.moves[effect.id] ?? text })}>
          <UsumText text={title} x={0} y={0} maxWidth={180} />
          {effect.turns !== null && <UsumText text={String(effect.turns)} x={194} y={0} align="right" />}
          <Piece name="info" x={198} y={0} w={20} h={20} />
        </button>
      })}
      <span style={{ display: 'block', height: effects.length * 22 }} />
    </div>
    {(['player', 'rival'] as const).map((value, i) => <button key={value} type="button" className="usum-control" style={box(i ? 281 : 13, 180, 24, 24)} aria-label={value === 'player' ? esArbol.yourTeam : esArbol.rivalTeam} onClick={() => { setPopup(null); setSide(value) }}>
      <Piece name="flecha" x={0} y={0} w={16} h={24} style={{ transform: i ? undefined : 'scaleX(-1)' }} />
    </button>)}
    {[157, 165].map((x, i) => <Piece key={x} name="punto-pagina" x={x} y={229} w={6} h={6} style={{ opacity: (side === 'player' ? 0 : 1) === i ? .8 : .3 }} />)}
    <BackButton onBack={onBack} />
    {popup && <InfoPopup {...popup} onClose={() => setPopup(null)} />}
  </div>
}
