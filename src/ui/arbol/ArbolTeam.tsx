import type { GameData, ResolvedSet } from '../../core/types'
import descriptions from '../../generated/arbol/descriptions-es.json'
import boxes from '../../generated/arbol/sprite-boxes.json'
import { speciesSprite } from '../common/spriteUrls'
import { cardModel, STAT_KEYS } from '../today/cardModel'
import { MoveList } from '../today/MoveList'
import { DetailTrigger } from '../common/DetailInspection'
import '../today/todayDetails.css'
import { esArbol } from '../../i18n/esArbol'

const base = import.meta.env.BASE_URL
type SpriteBoxes = { [id: string]: number[] }
const texts = descriptions as Record<'moves' | 'items' | 'abilities', Record<string, string>>

/**
 * Recorta el espacio transparente con las medidas del lote X4a; no descarga especies ajenas al reto. Encuadra por la caja `card` si la hay (voladores:
 * sin el pico del aleteo, Jose 09/12/2026) y si no por la unión de fotogramas (`[x, y, ancho, alto, …]`).
 */
export function ArbolSprite({ member, data }: { member: ResolvedSet; data: GameData }) {
  const id = data.dex.species[member.species]?.spriteId ?? member.species
  const [unionX, unionY, unionWidth, unionHeight, width, height] = (boxes.front as SpriteBoxes)[id] ?? [0, 0, 96, 96, 96, 96]
  const [x, y, right, bottom] = (boxes.card as SpriteBoxes)[id] ?? [unionX, unionY, unionX + unionWidth, unionY + unionHeight]
  const scale = Math.min(100 / (right - x), 80 / (bottom - y))
  return <span className="arbol-sprite" aria-hidden="true"><img src={speciesSprite(data.dex, member.species, 'front') ?? undefined} alt="" width={width} height={height}
    style={{ width: width * scale, height: height * scale, left: (100 - (right - x) * scale) / 2 - x * scale, top: 80 - (bottom - y) * scale - y * scale }} /></span>
}

function TypeIcon({ id, name }: { id: string; name: string }) {
  return <img className="arbol-type" data-type={id} src={`${base}ui/usum/tipos/${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()}.png`} alt={name} width={50} height={20} />
}

export function ArbolTeamCard({ member, data, selected, onSelect }: { member: ResolvedSet; data: GameData; selected?: boolean; onSelect?: () => void }) {
  const card = cardModel(member, data)
  return <article className="arbol-card arbol-team-card">
    <div className="arbol-mon-head"><ArbolSprite member={member} data={data} /><div><h3>{card.nameEs}</h3><div>{card.types.map(type => <TypeIcon key={type.id} id={type.id} name={type.label} />)}</div></div></div>
    <dl className="mon-facts">
      <div><dt>{esArbol.itemLabel}</dt><dd>{card.itemId ? <DetailTrigger detail={{ kind: 'item', id: card.itemId, name: card.itemName, description: texts.items[card.itemId] ?? esArbol.noDescription }}>{card.itemName}</DetailTrigger> : card.itemName}</dd></div>
      <div><dt>{esArbol.abilityLabel}</dt><dd>{card.abilityId ? <DetailTrigger detail={{ kind: 'ability', id: card.abilityId, name: card.abilityName, description: texts.abilities[card.abilityId] ?? esArbol.noDescription }}>{card.abilityName}</DetailTrigger> : card.abilityName}</dd></div>
    </dl>
    <dl className="arbol-stats">{STAT_KEYS.map((key, i) => <div key={key}><dt>{esArbol.statLabels[i]}</dt><dd>{card.stats[key]}</dd></div>)}</dl>
    <div className="arbol-moves"><MoveList moves={card.moves} showPp renderType={move => <TypeIcon id={move.typeName ?? ''} name={move.typeLabel ?? ''} />} /></div>
    {onSelect && <button type="button" aria-pressed={selected} onClick={onSelect}>{selected ? esArbol.selectedLead : esArbol.selectLead}<span className="sr-only"> {card.nameEs}</span></button>}
  </article>
}
