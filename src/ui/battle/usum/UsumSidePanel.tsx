import { useState } from 'react'
import type { GameData } from '../../../core/types'
import { speciesSprite } from '../../common/spriteUrls'
import { es } from '../../../i18n/es'
import type { SidePanelProps } from '../side/SidePanel'
import { BattleDetailCard, type BattleDetail } from '../side/BattleDetailCard'
import { statsWithBoosts } from '../side/sideModel'
import { CategoryIcon } from '../../common/CategoryIcon'
import { memberHpText } from '../party/partyModel'
import { UsumIcon } from './UsumIcon'
import { asset, TYPE_COLORS, TypePiece } from './UsumPieces'
import { UsumText, usumTextWidth } from './UsumText'
import './usum.css'

/** Paneles aprobados: misma información y categoría que el PWT, con las piezas y la paleta del Árbol. */
export function UsumSidePanel({ side, title, members, boosts, data }: SidePanelProps & { data?: GameData }) {
  const active = members.find(m => m.active) ?? members[0]
  const [selection, setSelection] = useState(null as { active: number; slot: number; detail: BattleDetail | null } | null)
  if (!active) return null
  const current = selection?.active === active.slot ? selection : null
  const mon = members.find(m => m.slot === current?.slot) ?? active
  const stats = statsWithBoosts(mon.stats, mon.active ? boosts : null)
  const chooseDetail = (detail: BattleDetail) => setSelection({ active: active.slot, slot: mon.slot, detail })
  return <section className="usum-side" data-side={side} aria-label={es.battle.side.panelLabel(title)}>
    <header className="usum-side-head">
      <h2 aria-label={title} style={{ position: 'relative', width: usumTextWidth(title) * 1.4, height: 24, margin: 0 }}>
        <span style={{ position: 'absolute', transform: 'scale(1.4)', transformOrigin: '0 0' }}><UsumText text={title} x={0} y={-2} color={side === 'player' ? '#8ff0c0' : '#ffd860'} /></span>
      </h2>
      <span role="img" aria-label={es.battle.side.alive(members.filter(m => !m.fainted).length, members.length)}>
        {members.map(m => <img key={m.slot} alt="" src={asset(`interfaz/${m.fainted ? 'ball-debilitado' : 'ball'}`)} width={14} height={14} />)}
      </span>
    </header>
    <article className="usum-side-card" aria-label={mon.name}>
      <div className="usum-side-id">
        {/* Alto explícito en el estilo: el preflight de Tailwind impone height:auto sobre el atributo y el sprite tapaba la barra de PS. */}
        <span style={{ position: 'relative', display: 'inline-block', width: 72, height: 64, overflow: 'hidden', flex: 'none' }}>{data && speciesSprite(data.dex, mon.speciesId, 'front') ? <img alt="" src={speciesSprite(data.dex, mon.speciesId, 'front')!} width={72} height={64} style={{ display: 'block', width: 72, height: 64, objectFit: 'contain' }} /> : <UsumIcon spriteId={mon.spriteId} x={16} y={17} fainted={mon.fainted} />}</span>
        <div><p>{mon.name} <small>{es.battle.party.levelLong(mon.level)}</small></p><div className="usum-side-types">{mon.types.map(t => <span key={t.id} role="img" aria-label={t.label}><TypePiece type={t.id} x={0} y={0} /></span>)}</div></div>
      </div>
      <div className="usum-side-hp-row"><div className="usum-side-hp"><span style={{ width: `${mon.hpPercent}%`, background: mon.hpPercent > 50 ? '#3ee06a' : mon.hpPercent > 20 ? '#f0c828' : '#f0603a' }} /></div>
      <span>{memberHpText(mon)}{mon.status ? ` · ${es.battle.status[mon.status as keyof typeof es.battle.status] ?? mon.status}` : ''}</span></div>
      <dl className="usum-side-stats">{stats.map(stat => <div key={stat.key}>
        <dt>{stat.key === 'hp' ? es.battle.summary.hp : es.battle.fieldStatus.statsShort[stat.key]}</dt><dd>{stat.value}</dd><dd className="usum-stage-slot">{stat.stage ? `${stat.stage > 0 ? '+' : ''}${stat.stage}` : ''}</dd>
      </div>)}</dl>
      <dl className="usum-side-facts">
        <dt>{es.battle.summary.item}</dt><dd><button type="button" disabled={!mon.itemId} onClick={() => chooseDetail({ kind: 'item', id: mon.itemId, name: mon.itemName })}>{mon.itemName}</button></dd>
        <dt>{es.battle.summary.ability}</dt><dd><button type="button" onClick={() => chooseDetail({ kind: 'ability', id: mon.abilityId, name: mon.abilityName })}>{mon.abilityName}</button></dd>
      </dl>
      <ul className="usum-side-moves">{mon.moves.map((move, i) => <li key={i}><button type="button" style={{ borderLeft: `4px solid ${TYPE_COLORS[move.typeName ?? 'Normal'] ?? TYPE_COLORS.Normal}` }} onClick={() => chooseDetail({ kind: 'move', move })} aria-label={es.battle.side.showMove(move.name)}>
        <span className="usum-side-type"><TypePiece type={move.typeName} x={0} y={0} /></span>
        {move.category && <CategoryIcon category={move.category} />}<span>{move.name}</span><small>{move.pp === null ? '' : `${move.pp}/${move.maxPp}`}</small>
      </button></li>)}</ul>
    </article>
    <div className="usum-side-bench">{members.filter(m => m.slot !== mon.slot).map(m => <button key={m.slot} type="button" aria-label={es.battle.side.showMon(m.name)} onClick={() => setSelection({ active: active.slot, slot: m.slot, detail: null })}>
      <UsumIcon spriteId={m.spriteId} x={2} y={0} fainted={m.fainted} /><span className="usum-side-hp"><span style={{ width: `${m.hpPercent}%` }} /></span>
    </button>)}</div>
    <p className="usum-side-hint">{es.battle.side.hint}</p>
    {current?.detail && <BattleDetailCard detail={current.detail} />}
  </section>
}
