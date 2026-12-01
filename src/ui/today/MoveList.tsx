import type { CSSProperties, ReactNode } from 'react'
import { es } from '../../i18n/es'
import { CategoryIcon } from '../common/CategoryIcon'
import { TypeBadge } from '../common/TypeBadge'
import { moveTileColor } from '../battle/moveTileColors'
import { DetailTrigger } from '../common/DetailInspection'
import type { MoveModel } from './cardModel'

/**
 * Los 4 movimientos como filas de rejilla fija: nombre y chip de tipo (ancho fijo, siempre en la misma columna) y debajo categoría con
 * su icono, potencia y precisión en columnas alineadas entre filas y tarjetas. Los usan las tarjetas del jugador y los detalles del rival.
 * `renderType` sustituye el chip de tipo (el Árbol usa los rótulos de tipo de USUM: el chip de Gen 5 desentona con su estilo).
 */
export function MoveList({ moves, label, showPp = false, renderType }: { moves: MoveModel[]; label?: string; showPp?: boolean; renderType?: (move: MoveModel) => ReactNode }) {
  return (
    <ul className="move-list" data-show-pp={showPp || undefined} aria-label={label}>
      {moves.map((move, index) => (
        <li key={`${move.id}-${index}`}>
          <DetailTrigger className="move-row" detail={{ kind: 'move', move }}
            style={{ '--move-color': moveTileColor(move.typeName) } as CSSProperties}>
            <span className="move-name">{move.name}</span>
            <span className="move-type">{move.typeName && move.typeLabel && (renderType ? renderType(move) : <TypeBadge typeName={move.typeName} label={move.typeLabel} />)}</span>
            <span className="move-stats">
              <span className="move-stat move-category">
                {move.category && <CategoryIcon category={move.category} />}
                {move.categoryLabel}
              </span>
              {' '}
              <span className="move-stat">
                {es.today.power} <span className="move-number">{move.power}</span>
              </span>
              {' '}
              <span className="move-stat">
                {es.today.accuracy} <span className="move-number">{move.accuracy}</span>
              </span>
              {showPp && <span className="move-stat">{es.battle.summary.pp} <span className="move-number">{move.maxPp ?? es.today.notApplicable}</span></span>}
            </span>
          </DetailTrigger>
        </li>
      ))}
    </ul>
  )
}
