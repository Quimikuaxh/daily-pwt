import { battleSpriteFit, type BattleSpriteBoxes } from './battleSpriteFit'
import { presentedActive } from '../../battle/presented'
import type { BattleChallenge } from './battleTypes'
import { Suspense, lazy, useRef, useState, type CSSProperties } from 'react'
import type { BattleView, MonView } from '../../battle/protocol'
import type { GameData } from '../../core/types'
import type { IntroPhase, SwitchAnimation } from '../../hooks/useBattle'
import { Sprite } from '../common/Sprite'
import { FieldLights } from './FieldLights'
import { VsBanner } from './VsBanner'
import { speciesSprite, substituteSprite, trainerSideSprite, trainerSprite, trainerVsSprite } from '../common/spriteUrls'
import { es } from '../../i18n/es'
import { DataBox } from './DataBox'
import { trainerSpriteFit } from './trainerSpriteFit'
import { IntroLayer, IrisWipe } from './IntroLayer'
import { MessageBox } from './MessageBox'
import { resolveHiddenPowerId } from '../../core/hiddenPower'
import type { MoveFxEvent } from './fx/MoveFx'
import { genderOfSpecies, speciesLabel } from './battleModel'
import { uiAsset, type Avatar } from './introAssets'
import { backSpriteHeight, MESSAGE_BOX_TOP, PLAYER_SPRITE_CENTER_X, PLAYER_SPRITE_SCALE, playerSpriteBottom, playerSpriteScale, substituteBackHeight } from './playerSpriteAnchor'
import { playerHandPoint, playerLandingPoint, rivalHandPoint, rivalLandingPoint } from './throwGeometry'

// Las animaciones de movimientos (DEC-53) van en su propio trozo: no pesan en la ruta crítica de Hoy (E2E-21) y se cargan durante la intro.
const MoveFx = lazy(() => import('./fx/MoveFx').then((module) => ({ default: module.MoveFx })))

type TopScreenProps = {
  spriteBoxes?: BattleSpriteBoxes
  campaign?: boolean
  view: BattleView | null
  data: GameData
  challenge: BattleChallenge
  introPhase: IntroPhase
  /** Cambio de Pokémon en curso (retirada y envío) de ese bando; `null` si no hay. */
  switchAnim: SwitchAnimation | null
  /** Separa retirada y envío sin inferirlos del Pokémon activo, que cambia entre ambas etapas. */
  switchStage?: 'recall' | 'send' | null
  avatar: Avatar
  /** Nombre del jugador en la pancarta VS (su nickname); sin él, el del protagonista (Nate o Rosa). */
  playerName?: string
  message: string | null
  onAdvance: () => void
  speed?: number
  reducedMotion?: boolean
  /** Movimiento que se anima ahora; `null` si no hay o si las animaciones están desactivadas (Ajustes o movimiento reducido). */
  moveFx?: MoveFxEvent | null
}

const FALLBACK_BOX = 96

function playerSpriteStyle(spriteHeight: number): CSSProperties {
  return { top: playerSpriteBottom(spriteHeight), '--player-scale': playerSpriteScale(spriteHeight) } as CSSProperties
}

/** El activo tal como se ve: con Ilusión, el Pokémon que imita (sprite, nombre y género; Jose, 17/11/2026). */
function activeMon(side: BattleView['player']): MonView | null {
  return presentedActive(side)
}

/** Tipo del movimiento animado; Poder Oculto, el real del Pokémon que lo usa (sale de sus IV). */
function moveFxType(event: MoveFxEvent, mon: MonView | null, team: BattleChallenge['playerTeam'], data: GameData): string | null {
  const set = mon ? team.find((candidate) => candidate.species === mon.species) : undefined
  return data.dex.moves[resolveHiddenPowerId(event.moveId, set?.ivs)]?.type
    ?? (event.moveId.startsWith('z') ? data.dex.moves[event.moveId.slice(1)]?.type : null) ?? null
}


/**
 * Sprite del Pokémon en el campo o, si tiene un sustituto en pie, el muñeco del sustituto (como N2/B2; decisión de Jose). Si el muñeco no
 * está descargado (`gen:sprites`), se sigue viendo el Pokémon.
 */
function MonSprite({ mon, side, data, box }: { mon: MonView; side: 'front' | 'back'; data: GameData; box?: number[] }) {
  const [substituteMissing, setSubstituteMissing] = useState(false)
  if (mon.substitute && !substituteMissing) {
    return <img className="bt-sprite bt-substitute" src={substituteSprite(side)} alt={es.battle.substitute(speciesLabel(data.names, mon.species))} onError={() => setSubstituteMissing(true)} />
  }
  if (box) {
    return <FittedSprite mon={mon} side={side} data={data} box={box} />
  }
  return <Sprite src={speciesSprite(data.dex, mon.forme ?? mon.species, side)} name={speciesLabel(data.names, mon.species)} width={FALLBACK_BOX} height={FALLBACK_BOX} className="bt-sprite" />
}

/** Recorta el lienzo transparente antes de aplicar la escala compartida de sprite y sombra. */
function FittedSprite({ mon, side, data, box, shadow = false }: { mon: MonView; side: 'front' | 'back'; data: GameData; box: number[]; shadow?: boolean }) {
  const fit = battleSpriteFit(box, side)
  const [failedSrc, setFailedSrc] = useState(null as string | null)
  const src = speciesSprite(data.dex, mon.forme ?? mon.species, side)
  return <span className={shadow ? 'bt-shadow-img' : 'bt-sprite'} style={{ position: 'relative', overflow: 'hidden', width: fit.width, height: fit.height }}>
    {src && failedSrc !== src && <img src={src} alt={shadow ? '' : speciesLabel(data.names, mon.species)} style={{ position: 'absolute', maxWidth: 'none', ...fit.image }} onError={() => setFailedSrc(src)} />}
    {(!src || failedSrc === src) && !shadow && <span className="sprite-fallback">{speciesLabel(data.names, mon.species)}</span>}
  </span>
}

/** Destello blanco y chispas naranjas al abrirse la escena tras la cortinilla, como en la presentación del PWT. */
const SPARKS = [20, 65, 110, 155, 200, 245, 290, 335] as const
function IntroFlash() {
  return (
    <div className="bt-intro-flash" aria-hidden="true">
      {SPARKS.map((angle) => <i key={angle} style={{ '--a': `${angle}deg` } as CSSProperties} />)}
    </div>
  )
}

/**
 * Sombra del Pokémon como en N2/B2: su propia silueta, oscura y aplastada contra el suelo desde los pies. Es el mismo GIF
 * que el sprite, así que sigue su animación fotograma a fotograma, y va dentro de `.bt-mon`, así que hereda la entrada,
 * los cambios y el KO. Decorativa: sin texto alternativo. Su imagen no lleva `bt-sprite`: no es un sprite del campo (los E2E de
 * escala y posición, E2E-16/23/24, miden solo los sprites).
 */
function MonShadow({ mon, side, data, box }: { mon: MonView; side: 'front' | 'back'; data: GameData; box?: number[] }) {
  const src = mon.substitute ? substituteSprite(side) : speciesSprite(data.dex, mon.forme ?? mon.species, side)
  if (!src) return null
  return (
    <span className="bt-shadow" aria-hidden="true">
      {box && !mon.substitute ? <FittedSprite mon={mon} side={side} data={data} box={box} shadow /> : <img className="bt-shadow-img" src={src} alt="" />}
    </span>
  )
}

/** Pantalla superior (256x192): fondo del PWT, Pokémon, cajas de datos, clima y caja de mensajes. */
export function TopScreen({ view, data, challenge, introPhase, switchAnim, avatar, message, onAdvance, speed, reducedMotion, moveFx = null, playerName, campaign = false, spriteBoxes }: TopScreenProps) {
  const fieldRef = useRef(null as HTMLElement | null)
  const rivalMon = view ? activeMon(view.rival) : null
  const playerMon = view ? activeMon(view.player) : null
  // La especie del set conserva nombre e identidad; la forma en combate elige sprite, sombra y anclaje tras la mega.
  const playerSpriteId = playerMon ? data.dex.species[playerMon.forme ?? playerMon.species]?.spriteId ?? playerMon.forme ?? playerMon.species : ''
  const rivalSpriteId = rivalMon ? data.dex.species[rivalMon.forme ?? rivalMon.species]?.spriteId ?? rivalMon.forme ?? rivalMon.species : ''
  // Con un sustituto en pie se ve el muñeco: el jugador se apoya por su alto (DEC-61).
  const playerBox = playerMon?.substitute ? undefined : spriteBoxes?.back[playerSpriteId]
  const rivalBox = rivalMon?.substitute ? undefined : spriteBoxes?.front[rivalSpriteId]
  const playerSpriteHeight = playerMon?.substitute ? substituteBackHeight() : playerBox ? battleSpriteFit(playerBox, 'back').height : backSpriteHeight(playerSpriteId)
  const playerLanding = playerBox ? { x: PLAYER_SPRITE_CENTER_X, y: Math.min(MESSAGE_BOX_TOP - 6, playerSpriteBottom(playerSpriteHeight) - playerSpriteHeight * playerSpriteScale(playerSpriteHeight) / 2) } : playerLandingPoint(playerSpriteId)
  const rivalLanding = rivalBox ? { x: 186, y: 97 - battleSpriteFit(rivalBox, 'front').height / 2 } : rivalLandingPoint(rivalSpriteId)

  return (
    <section ref={fieldRef} data-testid="field" className="bt-top bt-field" data-intro={introPhase} data-switch={switchAnim ?? undefined} aria-label={es.battle.fieldLabel}>
      {/* Cámara: fondo, luces, Pokémon y entrenadores se mueven juntos durante la intro (encuadre del rival y vuelta al
          plano general); cajas de PS, mensajes y efectos de movimiento quedan fuera y no se mueven. */}
      <div className="bt-camera">
      <img className="bt-bg" src={uiAsset(campaign ? 'bg/building.png' : 'bg/pwt.png')} alt="" />
      {!campaign && <FieldLights />}

      {rivalMon && (
        <div className="bt-mon bt-mon-rival" data-fainted={rivalMon.fainted} style={{ visibility: rivalMon.semiInvulnerable ? 'hidden' : undefined }}>
          <MonShadow mon={rivalMon} side="front" data={data} box={rivalBox} />
          <MonSprite mon={rivalMon} side="front" data={data} box={rivalBox} />
        </div>
      )}
      {playerMon && (
        <div className="bt-mon bt-mon-player" data-fainted={playerMon.fainted} data-oversize={playerSpriteScale(playerSpriteHeight) < PLAYER_SPRITE_SCALE || undefined} style={{ ...playerSpriteStyle(playerSpriteHeight), visibility: playerMon.semiInvulnerable ? 'hidden' : undefined }}>
          <MonShadow mon={playerMon} side="back" data={data} box={playerBox} />
          <MonSprite mon={playerMon} side="back" data={data} box={playerBox} />
        </div>
      )}

      {(introPhase !== 'done' || switchAnim !== null) && (
        <IntroLayer
          trainerName={challenge.trainer.nameEs}
          trainerSpriteUrl={trainerSprite(challenge.trainer.sprite)}
          trainerSpriteStyle={trainerSpriteFit(challenge.trainer.sprite)}
          avatar={avatar}
          player={{ hand: playerHandPoint(avatar), landing: playerLanding }}
          rival={{ hand: rivalHandPoint(challenge.trainer.sprite), landing: rivalLanding }}
        />
      )}
      <Suspense fallback={null}>
        <MoveFx
          event={moveFx}
          type={moveFx ? moveFxType(moveFx, moveFx.user === 'player' ? playerMon : rivalMon, moveFx.user === 'player' ? challenge.playerTeam : challenge.rivalTeam, data) : null}
          points={{ player: playerLanding, rival: rivalLanding }}
          speed={speed ?? 1}
          fieldRef={fieldRef}
        />
      </Suspense>
      </div>
      {!campaign && introPhase === 'enter' && <IntroFlash />}

      {rivalMon && <DataBox level={challenge.rivalTeam[rivalMon.teamIndex ?? view?.rival.active ?? 0]?.level} side="rival" mon={rivalMon} name={speciesLabel(data.names, rivalMon.species)} testId="rival-hp" gender={genderOfSpecies(challenge.rivalTeam, rivalMon.species)} speed={speed} reducedMotion={reducedMotion} />}
      {playerMon && <DataBox level={challenge.playerTeam[playerMon.teamIndex ?? view?.player.active ?? 0]?.level} side="player" mon={playerMon} name={speciesLabel(data.names, playerMon.species)} testId="player-hp" gender={genderOfSpecies(challenge.playerTeam, playerMon.species)} speed={speed} reducedMotion={reducedMotion} />}

      <MessageBox text={message} onAdvance={onAdvance} />
      {(introPhase === 'loading' || introPhase === 'iris') && <IrisWipe />}
      {introPhase === 'vs' && (
        <VsBanner campaign={campaign} playerName={playerName ?? avatar.name} playerSprite={avatar.front} playerSide={avatar.side} rivalName={challenge.trainer.nameEs}
          rivalSprite={trainerVsSprite(challenge.trainer.sprite)} rivalSide={trainerSideSprite(challenge.trainer.sprite)} speed={speed} reducedMotion={reducedMotion} />
      )}
    </section>
  )
}
