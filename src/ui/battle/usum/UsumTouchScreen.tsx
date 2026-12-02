import { useState, type ComponentProps, type CSSProperties } from 'react'
import type { GameData } from '../../../core/types'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import type { TouchScreen } from '../TouchScreen'
import { UsumText, usumTextWidth } from './UsumText'
import { asset, BackButton, box, categoryIconStyle, InfoButton, InfoPopup, MoveFrame, Piece, TYPE_COLORS, TypePiece, useUsumDescriptions } from './UsumPieces'
import { UsumFieldPanel } from './UsumFieldPanel'
import type { PartyMember } from '../party/partyModel'
import { UsumIcon } from './UsumIcon'
import { moveModel } from '../../today/cardModel'

type Props = ComponentProps<typeof TouchScreen> & { data?: GameData; members?: PartyMember[]; rivals?: PartyMember[]; usumGimmicks?: { mega: boolean; z: boolean; selected: 'mega' | 'zmove' | null; onToggle: (kind: 'mega' | 'zmove') => void } }

function AtlasPiece({ sx, sy, w, h, x, y, shadow, style }: { sx: number; sy: number; w: number; h: number; x: number; y: number; shadow?: boolean; style?: CSSProperties }) {
  const pos = `-${sx}px -${sy}px`
  return <span aria-hidden="true" style={{ ...box(x, y, w, h), background: shadow ? 'rgba(0,0,0,.408)' : `url(${asset('interfaz/menu-botones')}) ${pos} / 256px 256px`,
    maskImage: `url(${asset('interfaz/menu-botones-mascara')})`, maskPosition: pos, maskSize: '256px 256px', maskRepeat: 'no-repeat', ...style }} />
}

/** Categoría, potencia y precisión, como la ficha del movimiento en USUM y la de Hoy. */
function moveFacts(id: string, data?: GameData) {
  if (!data?.dex.moves[id]) return undefined
  const move = moveModel(id, data)
  return esArbol.moveStats(move.categoryLabel, String(move.power), String(move.accuracy))
}

/** Menú táctil 320 × 240: los botones nativos conservan teclado, foco y decisiones del motor. */
export function UsumTouchScreen(props: Props) {
  const { mode, canAct, members = [], rivals = [] } = props
  const [detailSlot, setDetailSlot] = useState(null as number | null)
  const descriptions = useUsumDescriptions()
  const detail = props.moves.find(move => { return move.slot === detailSlot })
  const main = mode !== 'moves' && mode !== 'field'
  return <section className="usum-touch" data-mode={mode} aria-label={es.battle.controlsLabel} onKeyDown={event => {
    if (event.key === 'Escape' && mode !== 'main' && detailSlot === null) { event.preventDefault(); props.onMode('main') }
  }}>
    {!canAct && <p className="sr-only">{es.battle.waitingTurn}</p>}
    {main && <>
      <Piece name="fondo-menu" x={0} y={0} w={320} h={240} />
      {[{ y: -6, flip: false }, { y: 206, flip: true }].map(({ y, flip }) => <span key={y} style={{ ...box(0, y, 320, 40), transform: flip ? 'scaleY(-1)' : undefined }}>
        <AtlasPiece sx={0} sy={210} w={160} h={40} x={0} y={0} style={{ transform: 'scaleX(-1)' }} />
        <AtlasPiece sx={0} sy={210} w={160} h={40} x={160} y={0} />
      </span>)}
      {[{ own: true, x: 120, y: 145, team: members }, { own: false, x: 204, y: 83, team: rivals }].map(({ own, x, y, team }) => {
        const mon = team.find(m => { return m.active })
        return <button key={String(own)} type="button" className="usum-control" style={box(x - 31, y - 32, 62, 60)} disabled={!canAct} aria-label={es.battle.fieldStatus.open} onClick={() => props.onMode('field')}>
          <Piece name="menu-bandeja-icono" x={1} y={18} w={60} h={40} />
          {mon && <UsumIcon spriteId={mon.spriteId} x={11} y={21} mirror={own} />}
          <Piece name="menu-info" x={0} y={0} w={24} h={24} />
        </button>
      })}
      <button type="button" className="usum-control usum-fight" style={box(232, 16, 88, 208)} disabled={!canAct} aria-label={es.battle.fight} onClick={() => props.onMode('moves')}>
        <AtlasPiece sx={0} sy={0} w={88} h={208} x={3} y={3} shadow /><AtlasPiece sx={0} sy={0} w={88} h={208} x={0} y={0} />
      </button>
      <button type="button" className="usum-control" style={box(-5, 13, 92, 106)} disabled={!canAct} aria-label={es.battle.switchMon} onClick={() => props.onMode('switch')}>
        <AtlasPiece sx={162} sy={0} w={92} h={106} x={3} y={3} shadow /><AtlasPiece sx={162} sy={0} w={92} h={106} x={0} y={0} />
      </button>
      <button type="button" className="usum-control" style={box(-5, 121, 92, 106)} disabled={!canAct} aria-label={es.battle.rivalTeamAria} onClick={props.onRival}>
        <AtlasPiece sx={162} sy={108} w={92} h={106} x={3} y={3} shadow /><AtlasPiece sx={162} sy={108} w={92} h={106} x={0} y={0} />
      </button>
      <button type="button" className="usum-control" style={box(75, 184, 170, 56)} disabled={!props.forfeitEnabled} aria-label={es.battle.forfeit} onClick={props.onForfeit}>
        {[true, false].map(shadow => <AtlasPiece key={String(shadow)} sx={90} sy={0} w={56} h={170} x={57 + (shadow ? 3 : 0)} y={-57 + (shadow ? 3 : 0)} shadow={shadow} style={{ transform: 'rotate(-90deg)' }} />)}
      </button>
    </>}
    {/* Con el menú principal, los ataques se montan ocultos (sin foco ni lectura) para que su texto ya esté pintado al pulsar
        LUCHAR: montarlos al abrir dejaba ~140 ms con los marcos vacíos (Jose, 02/12/2026). */}
    {(mode === 'moves' || (main && canAct)) && <div className="usum-moves-layer" data-prewarm={mode !== 'moves' || undefined} inert={mode !== 'moves' || undefined}
      aria-hidden={mode !== 'moves' || undefined} style={{ ...box(0, 0, 320, 240), visibility: mode === 'moves' ? undefined : 'hidden' }}>
      <div style={{ ...box(0, 0, 320, 240), background: 'radial-gradient(circle at 60% 55%, #1b6a66, #0a3134 70%)' }} />
      {canAct && props.usumGimmicks && <div className="usum-gimmicks">
        {props.usumGimmicks.mega && <button type="button" className="usum-control usum-mega" aria-label={esArbol.megaEvolution} aria-pressed={props.usumGimmicks.selected === 'mega'} onClick={() => props.usumGimmicks?.onToggle('mega')}>
          <Piece name="megaevolucion" x={-4} y={0} w={134} h={218} />
        </button>}
        {props.usumGimmicks.z && <button type="button" className="usum-control usum-z" aria-label={esArbol.zMove} aria-pressed={props.usumGimmicks.selected === 'zmove'} onClick={() => props.usumGimmicks?.onToggle('zmove')}>
          <Piece name="poder-z" x={-4} y={0} w={134} h={218} />
        </button>}
      </div>}
      {canAct && props.moves.map((move, i) => {
        const y = 20 + i * 52
        const category = props.data?.dex.moves[move.id]?.category
        return <div key={move.slot}>
          <button type="button" data-slot={move.slot} className="usum-control bt-move" aria-label={`${move.name}${move.pp ? ` PP ${move.pp.current}/${move.pp.max}` : ''}${move.disabledReason ? `. ${move.disabledReason}` : ''}`} disabled={!!move.disabledReason} onClick={() => props.onChooseMove(move.slot)} style={box(150, y, 180, 48)}>
            <MoveFrame color={TYPE_COLORS[move.typeName ?? 'Normal'] ?? TYPE_COLORS.Normal} />
            {/* Nombres largos (movimientos Z) se reducen de forma uniforme hasta el icono de categoría, sin estrecharse. */}
            <span style={{ position: 'absolute', left: 18, top: 0, transform: `scale(${Math.min(1, 106 / Math.max(1, usumTextWidth(move.name)))})`, transformOrigin: '0 75%' }}>
              <UsumText text={move.name} x={0} y={0} />
            </span>
            {/* El marco visible acaba en x≈168 (la pantalla corta el botón): arriba nombre y categoría a la derecha; abajo tipo (56) y PP
                con el mismo hueco. Con los tres en la fila de abajo, los PP de dos cifras pisaban la categoría. */}
            <TypePiece type={move.typeName} x={14} y={25} width={56} />
            <UsumText text={move.pp ? `PP ${move.pp.current}/${move.pp.max}` : 'PP —'} x={78} y={22} />
            {category && <span className="usum-move-category" aria-hidden="true" style={categoryIconStyle(category, 132, 5.25, 30.75)} />}
          </button>
          <InfoButton x={146} y={y - 6} label={es.battle.side.showMove(move.name)} onClick={() => setDetailSlot(move.slot)} />
        </div>
      })}
      <BackButton onBack={() => props.onMode('main')} />
      {detail && <InfoPopup title={detail.name} subtitle={moveFacts(detail.id, props.data)} text={descriptions.moves[detail.id] ?? esArbol.noDescription} onClose={() => setDetailSlot(null)} />}
    </div>}
    {mode === 'field' && canAct && props.view && props.names && <UsumFieldPanel view={props.view} names={props.names} members={members} rivals={rivals} onBack={() => props.onMode('main')} />}
  </section>
}
