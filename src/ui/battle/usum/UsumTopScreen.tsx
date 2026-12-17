/** Pantalla superior USUM: coordenadas y piezas de la maqueta aprobada, con el estado del combate real (DEC-116). */
import { lazy, Suspense, useRef, useState, type ComponentProps, type CSSProperties } from 'react'
import { presentedActive } from '../../../battle/presented'
import type { MonView } from '../../../battle/protocol'
import type { DexData, GameData } from '../../../core/types'
import { es } from '../../../i18n/es'
import { esArbol } from '../../../i18n/esArbol'
import { HP_BAR_ANIMATION_MS } from '../../../hooks/useBattle'
import { speciesSprite, substituteSprite, trainerSprite } from '../../common/spriteUrls'
import { usumTheme } from '../../console/themes/usum'
import type { TopScreen } from '../TopScreen'
import { battleSpriteFit } from '../battleSpriteFit'
import { genderOfSpecies, speciesLabel } from '../battleModel'
import { resolveHiddenPowerId } from '../../../core/hiddenPower'
import { useAnimatedValue } from '../useAnimatedValue'
import { UsumText, usumTextWidth, usumFitText, usumInkSpan } from './UsumText'
import './usum.css'
import { HpGauge, StatusPiece } from './UsumPieces'
import { UsumSendOut, type UsumSendKind } from './UsumSendOut'
import { USUM_INTRO_DURATIONS } from './usumIntroTimings'
import { UsumIntro } from './UsumIntro'
import { arbolPokemonSize, arbolPokemonSprite, arbolTrainerSprite } from './arbolSprites3d'
import { arbolSpriteAnchor, arbolSpritePlacement, arbolTrainerHand, type ArbolField } from '../../common/arbolSpritePlacement'

const MoveFx = lazy(() => import('../fx/MoveFx').then(module => ({ default: module.MoveFx })))
type Props = ComponentProps<typeof TopScreen>
const asset = usumTheme.asset
const box = (left: number, top: number, width?: number, height?: number): CSSProperties => ({ position: 'absolute', left, top, width, height })

/**
 * Corrección de color de los Pokémon 3D en combate: el render los saca lavados (luz y LUT, PENDIENTE «Sprites 3D»). Opción B que eligió Jose
 * el 10/12/2026 frente a una más suave; se quita cuando se rehaga el render.
 */
export const ARBOL_3D_FILTER = 'brightness(.82) saturate(1.35) contrast(1.15)'

/** Único punto de resolución de sprites del campo del Árbol: 3D publicable o GIF X4a. */
export function arbolBattleSprite(dex: DexData, mon: MonView, side: 'front' | 'back'): string | null {
  return mon.substitute ? substituteSprite(side) : arbolPokemonSprite(dex, mon.forme ?? mon.species, side).url
}

/** Rojo y Azul combaten en la arena de Campeones; no hay otro rival asignado a `tw` en el contrato de datos. */
export function arbolField(trainerId: string): 't1' | 't2' {
  return trainerId === 'rojo' || trainerId === 'azul' ? 't2' : 't1'
}

function Piece({ name, x, y, w, h, style }: { name: string; x: number; y: number; w: number; h: number; style?: CSSProperties }) {
  return <img src={asset(`interfaz/${name}`)} alt="" style={{ ...box(x, y, w, h), ...style }} />
}

/** Mano estimada en el encuadre fijo del entrenador; no depende del tamaño del Pokémon. */
export function usumRivalThrowOffset(targetX: number, targetY: number, field: ArbolField = 't1') {
  const hand = arbolTrainerHand(field)
  return { '--rival-throw-x': `${hand.x - targetX}px`, '--rival-throw-y': `${hand.y - targetY}px` } as CSSProperties
}

/**
 * Sombra del rival a escala (Jose, 17/12/2026): la mitad del ancho de su silueta en pantalla, mínimo 52 px, y cubre la huella desde el
 * origen del modelo hasta su punto más bajo (las patas delanteras de Groudon o Dialga quedan por delante del origen). En px del lienzo
 * del Pokémon: centro (`left`, `top`), ancho y alto.
 */
export function rivalShadow(metadata: { width: number; bounds: number[]; anchor: number[] | { x: number; y: number } }, placement: { width: number }) {
  const factor = placement.width / metadata.width
  const [anchorX, anchorY] = Array.isArray(metadata.anchor) ? metadata.anchor : [metadata.anchor.x, metadata.anchor.y]
  const width = Math.max(52, (metadata.bounds[2] - metadata.bounds[0]) * factor * .5)
  const forward = Math.max(0, (metadata.bounds[3] - anchorY) * factor)
  return { left: anchorX * factor, top: anchorY * factor + forward / 2, width, height: Math.max(width * .2, forward + width * .1) }
}

function FieldMon({ mon, side, data, bounds, send, speed, field }: { mon: MonView; side: 'front' | 'back'; data: GameData; bounds?: number[]; send?: UsumSendKind; speed?: number; field: ArbolField }) {
  const preferred = arbolBattleSprite(data.dex, mon, side)
  const fallback = mon.substitute ? substituteSprite(side) : speciesSprite(data.dex, mon.forme ?? mon.species, side)
  const [failedSources, setFailedSources] = useState([] as string[])
  const src = preferred && !failedSources.includes(preferred) ? preferred : fallback
  const metadata = !mon.substitute && src === preferred ? arbolPokemonSprite(data.dex, mon.forme ?? mon.species, side).metadata : undefined
  if (metadata && src && !failedSources.includes(src)) {
    const player = side === 'back'
    // Solo el rival toma el tamaño de su altura; el jugador conserva su encuadre (Jose, 16/12/2026).
    const placement = arbolSpritePlacement(metadata, side, player ? {} : { size: arbolPokemonSize(mon.forme ?? mon.species) })
    const [anchorX, anchorY] = arbolSpriteAnchor(metadata)
    return <div className={`usum-mon bt-mon-${player ? 'player' : 'rival'}`} data-fainted={mon.fainted}
      style={{ position: 'absolute', ...placement, ...(!player ? usumRivalThrowOffset(placement.left + (metadata.bounds[0] + metadata.bounds[2]) / 2 * placement.width / metadata.width, placement.top + (metadata.bounds[1] + metadata.bounds[3]) / 2 * placement.height / metadata.height, field) : {}), filter: ARBOL_3D_FILTER, visibility: mon.semiInvulnerable ? 'hidden' : undefined, '--mon-anchor-x': `${anchorX / metadata.width * 100}%`, '--mon-anchor-y': `${anchorY / metadata.height * 100}%`, '--send-anchor-x': `${(metadata.bounds[0] + metadata.bounds[2]) / 2 / metadata.width * 100}%`, '--send-anchor-y': `${(metadata.bounds[1] + metadata.bounds[3]) / 2 / metadata.height * 100}%` } as CSSProperties}>
      <UsumSendOut kind={send} side={side} speed={speed}>
      <span className="usum-mon-shadow" aria-hidden="true" style={{ ...(player ? { left: `${anchorX / metadata.width * 100}%`, top: `${anchorY / metadata.height * 100}%`, width: 52, height: 8 } : rivalShadow(metadata, placement)), transform: 'translate(-50%, -50%)' }} />
      <span className="bt-sprite" style={{ position: 'absolute', inset: 0 }}>
        <img key={src} src={src} alt={speciesLabel(data.names, mon.species)} style={{ width: '100%', height: '100%', maxWidth: 'none', imageRendering: 'auto' }}
          onError={() => setFailedSources(previous => [...previous, src])} />
      </span>
      </UsumSendOut>
    </div>
  }
  // X4a se recorta antes de ampliar; la forma mega elige su propia caja. El apoyo de los pies es fijo como en la maqueta.
  const fit = bounds && !mon.substitute ? battleSpriteFit(bounds, side) : null
  const player = side === 'back'
  const scale = player ? 2 : 1.65
  const width = fit?.width ?? (player ? 72 : 88)
  const height = fit?.height ?? (player ? 64 : 72)
  return <div className={`usum-mon bt-mon-${player ? 'player' : 'rival'}`} data-fainted={mon.fainted}
    style={{ ...box((player ? 85 : 297) - width * scale / 2, (player ? 240 : 174) - height * scale, width * scale, height * scale), ...(!player ? usumRivalThrowOffset(297, 174 - height * scale / 2, field) : {}), visibility: mon.semiInvulnerable ? 'hidden' : undefined }}>
    <UsumSendOut kind={send} side={side} speed={speed}>
    <span className="usum-mon-shadow" aria-hidden="true" />
    <span className="bt-sprite" style={{ ...box(0, 0, width, height), overflow: 'hidden', transform: `scale(${scale})`, transformOrigin: '0 0' }}>
      {src && !failedSources.includes(src) ? <img src={src} alt={mon.substitute ? es.battle.substitute(speciesLabel(data.names, mon.species)) : speciesLabel(data.names, mon.species)}
        style={{ position: 'absolute', maxWidth: 'none', ...(fit?.image ?? { width, height, objectFit: 'contain' }) }} onError={() => setFailedSources(previous => [...previous, src])} />
        : <span>{speciesLabel(data.names, mon.species)}</span>}
    </span>
    </UsumSendOut>
  </div>
}


function FieldTrainer({ id, sprite, field }: { id: string; sprite: string; field: ArbolField }) {
  const preferred = arbolTrainerSprite(id, sprite)
  const [failed, setFailed] = useState(null as string | null)
  const metadata = failed !== preferred.url ? preferred.metadata : undefined
  // Un único lienzo de espera: cambiar left/top/ancho entre fases recolocaba la silueta de golpe.
  const placement = metadata ? arbolSpritePlacement(metadata, 'trainer', { field, trainerId: id }) : { left: 342, top: 76, width: 50, height: 92 }
  return <img className="usum-trainer" src={metadata ? preferred.url : trainerSprite(sprite)} alt=""
    style={{ ...placement, ...(metadata ? { objectFit: 'fill', filter: 'none', imageRendering: 'auto' } : {}) } as CSSProperties}
    onError={() => setFailed(preferred.url)} />
}


// El glifo de género de la fuente de números tiene la tinta 2 px más baja que la del nombre (fuente de combate):
// sin subirlo queda descentrado y la barra de PS le tapa el pie.
const GENDER_LIFT = 2

/** Fila de 120 px: reserva nivel y género antes de ajustar el nombre largo. */
export function usumHudRow(name: string, gender: 'M' | 'F' | undefined, level: number) {
  // Huecos medidos por la tinta, no por los lienzos: cada lienzo es transparente y reserva la celda entera (14 px + contorno), así que
  // pueden solaparse sin taparse. Con 12 px entre lienzos no cabían nombres como Tentacruel (Jose, 10/12/2026).
  const gap = 4
  const levelX = 120 - usumTextWidth(`l${level}`, 'numeros')
  const genderX = gender ? levelX - gap - usumInkSpan(gender, 'numeros').end : levelX
  // La tinta de la última letra puede pasar 1 px de su avance (la «t»).
  const nameWidth = Math.min(usumTextWidth(name, 'combate'), genderX - gap - 1 - 1)
  const nameText = usumFitText(name, 'combate', nameWidth)
  return { nameText, nameX: 1, nameWidth, genderX, levelX, numberX: levelX + usumTextWidth('l', 'numeros') }
}

function Hud({ mon, side, data, gender, level = 50, speed = 1, reducedMotion = false }: {
  mon: MonView; side: 'player' | 'rival'; data: GameData; gender?: 'M' | 'F'; level?: number; speed?: number; reducedMotion?: boolean
}) {
  const own = side === 'player'
  const hasHp = own && mon.hp !== undefined && mon.maxHp !== undefined
  const target = hasHp ? mon.hp! : mon.hpPercent
  const shown = useAnimatedValue(target, { durationMs: HP_BAR_ANIMATION_MS / speed, enabled: !reducedMotion, resetKey: `${mon.teamIndex ?? ''}:${mon.species}` })
  const percent = Math.max(0, Math.min(100, hasHp ? shown / (mon.maxHp || 1) * 100 : shown))
  const name = speciesLabel(data.names, mon.species)
  const status = mon.status ? es.battle.status[mon.status as keyof typeof es.battle.status] ?? mon.status : null
  const x = own ? 0 : 268
  const y = own ? 207 : 0
  const row = usumHudRow(name, gender, level)
  return <div data-testid={`${side}-hp`} className="usum-hud">
    <div aria-hidden="true">
      <Piece name={own ? 'ps-jugador' : 'ps-rival'} x={own ? 0 : 272} y={own ? 214 : 9} w={own ? 120 : 128} h={own ? 26 : 20} />
      <UsumText text={row.nameText} x={x + row.nameX} y={own ? 203 : -4} font="combate" maxWidth={row.nameWidth} />
      {gender && <UsumText text={gender} x={x + row.genderX} y={y - GENDER_LIFT} font="numeros" color={gender === 'M' ? '#4a9cff' : '#ff7ad0'} />}
      {/* «Lv» con el pie a la altura del de los números (su tinta está 1 px más baja en la fuente): si no, la barra de PS le tapa el pie. */}
      <UsumText text="l" x={x + row.levelX} y={y - 1} font="numeros" color="#e3c549" />
      <UsumText text={String(level)} x={x + row.numberX} y={y - 1} font="numeros" />
      <HpGauge percent={percent} x={own ? 2 : 284} y={own ? 219 : 10} />
      {hasHp && <UsumText text={`${Math.round(shown)}／${mon.maxHp}`} x={10} y={229} font="numeros" />}
      <StatusPiece status={mon.status} x={own ? 94 : 256} y={own ? 219 : 10} compact />
    </div>
    <span className="sr-only">{name} {es.battle.party.levelLong(level)}. {es.battle.hpLabel} {hasHp ? `${Math.round(shown)}/${mon.maxHp}` : `${Math.round(percent)}%`}{status ? `. ${status}` : ''}</span>
  </div>
}

/** Ajusta los saltos a los avances reales de la ROM, sin cortar palabras ni perder texto del mensaje accesible. */
export function usumMessageLines(text: string): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word
      // La caja reserva 15 px a cada lado; el ancho se mide con el avance de cada glifo.
      if (usumTextWidth(next) > 370 && line) { lines.push(line); line = word } else line = next
    }
    lines.push(line)
  }
  // Conserva el anuncio completo también en su versión accesible.
  return lines.length > 2 ? [lines[0], lines.slice(1).join(' ')] : lines
}

function Message({ text, onAdvance }: { text: string | null; onAdvance: () => void }) {
  const lines = text ? usumMessageLines(text) : []
  return <div className="usum-message" onClick={onAdvance}>
    {text && <div aria-hidden="true" style={{ ...box(0, 0, 400, 46), opacity: 230 / 255 }}>
      <Piece name="mensaje" x={0} y={0} w={16} h={46} style={{ objectFit: 'cover', objectPosition: 'left' }} />
      <div style={{ ...box(16, 0, 368, 46), background: `url(${asset('interfaz/mensaje')}) center / 100% 100%` }} />
      <Piece name="mensaje" x={384} y={0} w={16} h={46} style={{ objectFit: 'cover', objectPosition: 'left', transform: 'scaleX(-1)' }} />
      {lines.map((line, i) => <UsumText key={i} text={line} x={15} y={(lines.length === 1 ? 12 : 5) + i * 18} maxWidth={370} />)}
    </div>}
    <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{text}</span>
  </div>
}

export function UsumTopScreen({ view, data, challenge, introPhase, switchAnim, switchStage, message, onAdvance, speed, reducedMotion, moveFx, spriteBoxes }: Props) {
  const ref = useRef(null as HTMLElement | null)
  const own = view ? presentedActive(view.player) : null
  const rival = view ? presentedActive(view.rival) : null
  const field = arbolField(challenge.trainer.id)
  const bounds = (mon: MonView, side: 'front' | 'back') => { return spriteBoxes?.[side][data.dex.species[mon.forme ?? mon.species]?.spriteId ?? mon.forme ?? mon.species] }
  const user = moveFx?.user === 'rival' ? rival : own
  const team = moveFx?.user === 'rival' ? challenge.rivalTeam : challenge.playerTeam
  const set = user ? team[user.teamIndex ?? 0] : undefined
  const moveId = moveFx ? resolveHiddenPowerId(moveFx.moveId, set?.ivs) : ''
  const type = data.dex.moves[moveId]?.type ?? (moveId.startsWith('z') ? data.dex.moves[moveId.slice(1)]?.type : null) ?? null
  const sendFor = (side: 'player' | 'rival'): UsumSendKind | undefined => {
    if (introPhase === (side === 'player' ? 'playerSend' : 'rivalSend')) return side === 'player' ? 'playerSend' : 'rivalSend'
    if (switchAnim?.startsWith(side) && (switchAnim.endsWith('-send') || switchStage === 'send')) return 'switch'
    return undefined
  }
  return <section ref={ref} className="usum-top" data-testid="field" data-intro={introPhase} data-message={message ? true : undefined} data-switch={switchAnim ?? undefined} data-switch-stage={switchStage ?? undefined} data-reduced-motion={reducedMotion || undefined}
    style={{ '--speed': speed ?? 1, '--trainer-send': `${USUM_INTRO_DURATIONS.rivalSend}ms` } as CSSProperties} aria-label={esArbol.battleField}>
    <img className="usum-field" src={asset(`escenario/${field}`)} alt="" />
    <FieldTrainer id={challenge.trainer.id} sprite={challenge.trainer.sprite} field={field} />
    {rival && <FieldMon speed={speed} key={`rival-${rival.teamIndex ?? rival.species}`} send={sendFor('rival')} mon={rival} side="front" data={data} bounds={bounds(rival, 'front')} field={field} />}
    {own && <FieldMon speed={speed} key={`player-${own.teamIndex ?? own.species}`} send={sendFor('player')} mon={own} side="back" data={data} bounds={bounds(own, 'back')} field={field} />}
    <Suspense fallback={null}><MoveFx event={moveFx ?? null} type={type} points={{ player: { x: 85, y: 176 }, rival: { x: 297, y: 115 } }}
      speed={speed ?? 1} fieldRef={ref} width={400} height={240} /></Suspense>
    {rival && <Hud mon={rival} side="rival" data={data} gender={genderOfSpecies(challenge.rivalTeam, rival.species)} level={challenge.rivalTeam[rival.teamIndex ?? view?.rival.active ?? 0]?.level} speed={speed} reducedMotion={reducedMotion} />}
    {own && <Hud mon={own} side="player" data={data} gender={genderOfSpecies(challenge.playerTeam, own.species)} level={challenge.playerTeam[own.teamIndex ?? view?.player.active ?? 0]?.level} speed={speed} reducedMotion={reducedMotion} />}
    <UsumIntro phase={introPhase} trainerId={challenge.trainer.id} trainerName={challenge.trainer.nameEs} speed={speed} reducedMotion={reducedMotion} />
    <Message text={introPhase === 'vs' ? esArbol.introChallenge(challenge.trainer.classEs ?? esArbol.trainerClass(challenge.trainer.gender), challenge.trainer.nameEs) : message} onAdvance={onAdvance} />
  </section>
}
