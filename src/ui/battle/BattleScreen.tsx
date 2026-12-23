import { moveNameEs } from '../../battle/moveNameEs'
import { OverlayTheme } from '../common/OverlayTheme'
import { presentedActive } from '../../battle/presented'
import { trainerSprite, trainerVsSprite } from '../common/spriteUrls'
import { substituteAiForSeed } from '../../battle/seed'
import type { BattleChallenge } from './battleTypes'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { battleMusicFor, CRITICAL_HEALTH_MUSIC, getAudio, LAST_POKEMON_MUSIC, SFX_IDS } from '../../audio/audio'
import { MUSIC_CHANGE_FADE_MS } from '../../audio/audioEngine'
import type { BattleClient } from '../../battle/client'
import type { AiKind, BattleGeneration, BattleRequest, EngineEnd } from '../../battle/protocol'
import { MAX_TURNS } from '../../config'
import type { GameData } from '../../core/types'
import { HP_BAR_ANIMATION_MS, useBattle, type BattleParams } from '../../hooks/useBattle'
import type { BattleMode } from '../../storage/gameStore'
import { useReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { useSwitchCount } from './side/useSwitchCount'
import { es } from '../../i18n/es'
import { Dialog } from '../common/Dialog'
import { Modal } from '../common/Modal'
import { SoundSettings } from '../menu/SoundSettings'
import type { AnimationMode, SoundPrefs } from '../../storage/settings'
import { HistoryDialog } from './HistoryDialog'
import { RemainingIndicator } from './RemainingIndicator'
import { ChromeIcon } from './ChromeIcon'
import { TopScreen } from './TopScreen'
import type { BattleSpriteBoxes } from './battleSpriteFit'
import { PartyScreen } from './party/PartyScreen'
import { introImagesReady, introImageUrls, type IntroImagesWait, PARTY_SCREEN_IMAGES, preloadItemIcons, useImagesReady } from './preloadAssets'
import { partyMembers, requestFromView, rivalMembers } from './party/partyModel'
import { TouchBackground, TouchScreen, type TouchMode } from './TouchScreen'
import { FieldPanel, FieldPill } from './FieldStatus'
import { LiveRequestRow, LiveWatching, useLiveInbox } from './LiveInbox'
import type { CloudApi } from '../../cloud/api'
import { canChoose, hasOnlyForcedMove, isForcedSwitch, moveOptions, playerInPinch, lastPokemonThemeOn, switchBlockedReason, switchOptions } from './battleModel'
import { VS_LOGO, avatarForSeed } from './introAssets'
import { menuSoundFor } from './menuSounds'
import { SCREEN_HEIGHT, OUTER_MARGIN, SCREEN_WIDTH, STAGE_HEIGHT, useStageScale } from './useStageScale'
import type { CampaignPresentation } from './battleTypes'
export type { CampaignPresentation } from './battleTypes'
import { esTower } from '../../i18n/esTower'
import './battle.css'
import { esArbol } from '../../i18n/esArbol'
import { usumStageScaleFor, USUM_SIDE_PANEL_WIDTH, USUM_STAGE_HEIGHT, USUM_STACKED_HEIGHT } from './usum/usumStageScale'
import { USUM_INTRO_DURATIONS } from './usum/usumIntroTimings'

// Las fuentes USUM y su HUD solo se descargan al montar un combate Gen 7.
const UsumTouchScreen = lazy(() => import('./usum/UsumTouchScreen').then(module => ({ default: module.UsumTouchScreen })))
const UsumPartyScreen = lazy(() => import('./usum/UsumPartyScreen').then(module => ({ default: module.UsumPartyScreen })))
const UsumSidePanel = lazy(() => import('./usum/UsumSidePanel').then(module => ({ default: module.UsumSidePanel })))
const UsumTopScreen = lazy(() => import('./usum/UsumTopScreen').then(module => ({ default: module.UsumTopScreen })))

// Paneles laterales (RF-44c): solo se descargan con la ventana ancha (llevan las descripciones de movimientos, objetos y habilidades).
const SidePanel = lazy(() => import('./side/SidePanel').then((module) => ({ default: module.SidePanel })))

type BattleScreenProps = {
  /** El Árbol carga su HUD con la pantalla del modo para reanudar sin un fotograma vacío (DEC-116). Solo se usa en Gen 7. */
  topScreen?: typeof TopScreen
  /** El Árbol inyecta sus menús ya cargados para reanudar sin ocultar el campo en un Suspense. */
  usumScreens?: {
    touch: typeof import('./usum/UsumTouchScreen').UsumTouchScreen
    party: typeof import('./usum/UsumPartyScreen').UsumPartyScreen
    side: typeof import('./usum/UsumSidePanel').UsumSidePanel
  }
  campaign?: CampaignPresentation
  tower?: { round: number; total: number }
  /** Espera de la intro por sus imágenes (UT-181); por defecto, decodificarlas con tope (`introImagesReady`). */
  introImages?: IntroImagesWait
  client: BattleClient
  data: GameData
  challenge: BattleChallenge
  playerLead: number
  battleSeed: string
  ai?: AiKind
  spriteBoxes?: BattleSpriteBoxes
  generation?: BattleGeneration
  musicOverride?: string
  /**
   * Etiqueta OFICIAL/PRÁCTICA y textos de salir y rendirse (PRD §10.2). Por defecto, práctica. `replay` (F5, RF-127): repetición, sin menú
   * de combate; en su lugar van `controls` y «Volver» sale sin confirmar. `controls` recibe `openTeam`, que abre la pantalla de equipo de
   * un bando en solo lectura, con Datos (decisión de Jose, 29/10/2026).
   */
  mode?: BattleMode | 'replay'
  /** En el visor, otra etiqueta en vez de REPETICIÓN (el directo, RF-111c: EN DIRECTO). */
  /** Directo (RF-111c): en el oficial con cuenta, quien pida ver el combate (se contesta en la fila de los contadores). */
  liveApi?: CloudApi
  replayBadge?: { text: string; label: string }
  /** Rótulo del contador del jugador: «Tú» o, en el visor del combate de otro (amigo, directo, enlace ajeno), su nickname. */
  playerLabel?: string
  /** Nickname de quien juega, para la pancarta VS; si el combate es de otro, va su `playerLabel`. */
  trainerName?: string
  controls?: (openTeam: (side: ReplayTeam) => void) => ReactNode
  /** Reanudación de un oficial guardado: sin intro y con las decisiones ya tomadas reproducidas. */
  replay?: BattleParams['replay']
  onDecision?: BattleParams['onDecision']
  onSettled?: BattleParams['onSettled']
  onReplayFailed?: BattleParams['onReplayFailed']
  paused?: BattleParams['paused']
  /** Velocidad de Ajustes; al cambiarla con el botón del combate se avisa para guardarla. */
  initialSpeed?: BattleParams['initialSpeed']
  onSpeedChange?: BattleParams['onSpeedChange']
    /** Animaciones del combate (Ajustes): por defecto «Siempre», aunque el sistema pida reducir movimiento. */
  animations?: AnimationMode
  /** Sonido y volumen de Ajustes; con `onSoundChange`, el botón Sonido los cambia desde el combate (decisión de Jose, DEC-57). */
  sound?: SoundPrefs
  onSoundChange?: (sound: SoundPrefs) => void
  /** Visor de repeticiones: música silenciada por el botón del visor (no se guarda). */
  musicMuted?: boolean
  onFinish: (ended: EngineEnd) => void
  onExit: () => void
}

/** Bando cuyo equipo se consulta en el visor de repeticiones. */
export type ReplayTeam = 'player' | 'rival'

type PendingDialog = 'forfeit' | 'exit' | 'history' | 'sound' | null

/** Menú elegido para una petición concreta: cuando llega otra petición (turno nuevo) se vuelve al menú principal. */
type TouchChoice = { request: BattleRequest | null; mode: TouchMode }

const isInteractive = (target: EventTarget | null): boolean => target instanceof HTMLElement && target.closest('button, a, input, select, textarea, [role="dialog"]') !== null

export function BattleScreen({ client, data, challenge, playerLead, battleSeed, ai = 'heuristic', spriteBoxes, generation, musicOverride, mode = 'practice', replayBadge, playerLabel = es.battle.you, liveApi, controls, replay, onDecision, onSettled, onReplayFailed, paused, initialSpeed, onSpeedChange, animations = 'always', sound, onSoundChange, musicMuted = false, onFinish, onExit, trainerName, introImages = introImagesReady, campaign, tower, topScreen, usumScreens }: BattleScreenProps) {
  const { trainer, rivalTeam, playerTeam } = challenge
  const towerLabel = tower ? esTower.mode(tower.round, tower.total) : undefined
  const speciesName = (speciesId: string, fallback: string): string => data.names.species[speciesId] ?? fallback
  // Grito de una especie: va por su `spriteId` (las formas tienen el suyo o el de la especie base; `gen:cries`).
  const cryIdOf = useCallback((speciesId: string): string => data.dex.species[speciesId]?.spriteId ?? speciesId, [data])

  const avatar = useMemo(() => campaign?.avatar ?? avatarForSeed(battleSeed), [battleSeed, campaign?.avatar])
  const reducedMotion = useReducedMotion(animations)
  const arbolLog = useMemo(() => generation === 7 ? {
    ...es.log,
    challenge: (_title: string, name: string) => esArbol.introChallenge(trainer.classEs ?? esArbol.trainerClass(trainer.gender), name),
    trainerSends: (name: string, pokemon: string) => esArbol.introSends(trainer.classEs ?? esArbol.trainerClass(trainer.gender), name, pokemon),
  } : undefined, [generation, trainer.classEs, trainer.gender])
  const battle = useBattle({
    reducedMotion,
    introDurations: generation === 7 ? USUM_INTRO_DURATIONS : undefined,
    client,
    init: { battleSeed, ...(generation ? { generation } : {}), player: playerTeam, playerLead, rival: rivalTeam, ai, maxTurns: MAX_TURNS,
      substituteAi: mode === 'official' ? substituteAiForSeed(battleSeed) : 'avoid-status',
    },
    translateContext: { names: data.names, trainer: { nameEs: trainer.nameEs, category: trainer.category, gender: trainer.gender }, log: arbolLog },
    intro: campaign?.intro ?? {
      rivalLead: speciesName(rivalTeam[0].species, rivalTeam[0].nameEs),
      playerLead: speciesName(playerTeam[playerLead].species, playerTeam[playerLead].nameEs),
    },
    skipIntro: campaign?.resumed,
    onFinish,
    replay,
    onDecision,
    onSettled,
    onReplayFailed,
    paused,
    initialSpeed,
    onSpeedChange,
    playSfx: campaign?.playSfx,
    playCry: campaign?.playCry ?? ((species, faint) => getAudio().playCry(cryIdOf(species), { faint })),
    introReady: () => generation === 7
      ? import('./usum/preloadUsumAssets').then(({ USUM_UI_IMAGES }) => introImages([...USUM_UI_IMAGES]))
      : introImages(campaign ? [avatar.front, trainerVsSprite(trainer.sprite), trainerSprite(trainer.sprite), VS_LOGO] : introImageUrls(avatar, trainer.sprite)),
  })

  const layoutRef = useRef(null as HTMLDivElement | null)
  const reservedHeight = campaign?.reservedHeight ?? 0
  const { scale, layout, frame, sideZoom } = useStageScale(layoutRef, reservedHeight, generation === 7 ? usumStageScaleFor : undefined)
  const BattleSidePanel = generation === 7 ? usumScreens?.side ?? UsumSidePanel : campaign?.SidePanel ?? SidePanel
  const BattlePartyScreen = generation === 7 ? usumScreens?.party ?? UsumPartyScreen : PartyScreen
  const BattleTouchScreen = generation === 7 ? usumScreens?.touch ?? UsumTouchScreen : TouchScreen
  const panels = layout === 'panels' || layout === 'panels-side'
  const [touchChoice, setTouchChoice] = useState({ request: null, mode: 'main' } as TouchChoice)
  const [dialog, setDialog] = useState(null as PendingDialog)
  // Petición de cambio forzado ya contestada: la pantalla de equipo se cierra al elegir para que se vea el lanzamiento de la Poké Ball del nuevo Pokémon.
  const [answeredForcedRequest, setAnsweredForcedRequest] = useState(null as BattleRequest | null)
  // Equipo rival abierto desde el cambio forzado (botón RIVAL de la pantalla de equipo): al volver, se sigue eligiendo sustituto.
  const [rivalPeek, setRivalPeek] = useState(null as BattleRequest | null)
  // Visor (F5): equipo abierto con los botones de la barra; se cierra con Volver de la pantalla de equipo.
  const [replayTeam, setReplayTeam] = useState(null as ReplayTeam | null)
  // Pantalla «Estado» (RF-44b): abierta en el visor y lo último pulsado, que se ve en la caja de mensajes mientras no llegue otro mensaje.
  const [replayStatus, setReplayStatus] = useState(false)
  const [fieldNote, setFieldNote] = useState(null as { text: string; over: string | null } | null)
  // Campaña: aviso de HUIR (no se huye de un entrenador) sobre el mensaje, hasta la siguiente acción.
  const [runNote, setRunNote] = useState(null as string | null)

  const { request, lastChoiceRequest, choose, advance } = battle
  const menuRequest = request ?? lastChoiceRequest
  const canActNow = battle.canAct && canChoose(request)
  const forcedSwitch = isForcedSwitch(menuRequest)
  const forcedSwitchPending = forcedSwitch && answeredForcedRequest !== menuRequest
  const moves = moveOptions(menuRequest, data)
  const blockedReason = menuRequest === null ? null : switchBlockedReason(menuRequest, switchOptions(menuRequest, data.names))
  // En el visor no hay petición del simulador: las placas salen de la vista grabada.
  const partyRequest = mode === 'replay' ? requestFromView(battle.view, playerTeam) : menuRequest
  const evolutionsOf = campaign?.evolutionsOf
  const members = useMemo(() => {
    const team = partyMembers(partyRequest, battle.view, data, playerTeam)
    return evolutionsOf ? team.map((member) => ({ ...member, evolutions: evolutionsOf(member.speciesId) })) : team
  }, [partyRequest, battle.view, data, playerTeam, evolutionsOf])
  const rivals = useMemo(() => rivalMembers(battle.view, data, rivalTeam), [battle.view, data, rivalTeam])
  // Paneles laterales (RF-44c): los PS y el estado, de la vista que se está enseñando (la petición llega antes de que acabe de animarse el
  // turno y adelantaría el resultado).
  const sideMembers = useMemo(() => partyMembers(requestFromView(battle.view, playerTeam, data), battle.view, data, playerTeam), [battle.view, data, playerTeam])
  const panelKey = useSwitchCount(sideMembers.find((member) => member.active)?.slot ?? null, rivals.find((member) => member.active)?.slot ?? null)
  const touchMode: TouchMode = forcedSwitchPending ? (rivalPeek === menuRequest ? 'rival' : 'switch') : touchChoice.request === menuRequest ? touchChoice.mode : 'main'
  const ended = battle.ended !== null

  // Música del rival (DEC-57): se descargan su pista y los efectos al entrar; suena desde el iris de la intro (o desde el principio al
  // reanudar un oficial, que no tiene intro) y se funde al terminar el combate, al salir o al desmontar. La velocidad no la cambia.
  // En el visor (RF-128) la pantalla se vuelve a montar en cada salto: la música sigue sin cortarse y la para el visor al salir.
  // Con el último Pokémon del rival en el campo, su tema en vez del del rival, con transición (decisión de Jose, 30/10/2026); sigue
  // sonando cuando ese último cae.
  const rivalMusic = musicOverride ?? campaign?.music ?? battleMusicFor(trainer)
  // Con «Tema del último Pokémon» desactivado en Ajustes (Jose, 03/11/2026), sigue el del rival.
  // También en la campaña de Teselia (Jose, 15/11/2026).
  const music = sound?.lastPokemonMusic !== false && lastPokemonThemeOn(battle.view) ? LAST_POKEMON_MUSIC : rivalMusic
  // Gritos (Jose, 31/10/2026): solo los de los Pokémon de este combate, como la música.
  const cries = useMemo(() => [...playerTeam, ...rivalTeam].map((set) => cryIdOf(set.species)), [playerTeam, rivalTeam, cryIdOf])
  useEffect(() => {
    if (campaign) {
      campaign.registerMusic?.()
      getAudio().preload([rivalMusic, LAST_POKEMON_MUSIC, CRITICAL_HEALTH_MUSIC], [])
      campaign.preload([...playerTeam, ...rivalTeam].map((set) => set.species))
    } else getAudio().preload([rivalMusic, LAST_POKEMON_MUSIC, CRITICAL_HEALTH_MUSIC], SFX_IDS, cries)
  }, [rivalMusic, cries, campaign, playerTeam, rivalTeam])
  // Iconos de la ficha del objeto (paneles laterales): ya pedidos desde Hoy para el reto del día; aquí, para repeticiones y directos.
  useEffect(() => preloadItemIcons(challenge), [challenge])
  // `musicMuted`: la música silenciada en el visor de repeticiones (Jose, 03/11/2026); los efectos y los gritos siguen.
  const musicOn = !musicMuted && battle.introPhase !== 'loading' && (mode === 'replay' || !ended)
  // Parar va aparte de cambiar de tema: al pasar al del último Pokémon no se para la música (ni se pierde la de vida baja).
  useEffect(() => {
    if (!musicOn || mode === 'replay') return
    const audio = getAudio()
    return () => audio.stopMusic()
  }, [musicOn, mode])
  const playedMusic = useRef(null as string | null)
  useEffect(() => {
    if (!musicOn) return
    const change = playedMusic.current !== null && playedMusic.current !== music
    getAudio().playMusic(music, change ? { crossfadeMs: MUSIC_CHANGE_FADE_MS } : undefined)
    playedMusic.current = music
  }, [musicOn, music])

  // Música de vida baja (decisión de Jose, 30/10/2026; antes, un pitido): mientras el Pokémon del jugador tiene la barra en rojo, desde
  // que la barra termina de bajar, corta la del rival y suena ella desde el principio, en bucle. Al curarse, al cambiarlo, al debilitarse
  // (PS a 0), al terminar el combate o al salir, vuelve la del rival por donde iba; si vuelve a estar en rojo, empieza otra vez.
  // Con «Música de vida baja» desactivada en Ajustes (Jose, 03/11/2026), no suena.
  const pinch = musicOn && sound?.pinchMusic !== false && playerInPinch(battle.view)
  const barMs = HP_BAR_ANIMATION_MS / battle.speed
  useEffect(() => {
    if (!pinch) return
    const audio = getAudio()
    const timer = setTimeout(() => audio.setPinchMusic(CRITICAL_HEALTH_MUSIC), barMs)
    return () => {
      clearTimeout(timer)
      audio.setPinchMusic(null)
    }
  }, [pinch, barMs])

  const autoChosenFor = useRef(request)
  useEffect(() => {
    if (!canActNow || !hasOnlyForcedMove(request) || autoChosenFor.current === request) return
    autoChosenFor.current = request
    choose({ type: 'move', slot: 1 })
  }, [canActNow, request, choose])

  useEffect(() => {
    if (dialog !== null) return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.key !== 'Enter' && event.key !== ' ') || isInteractive(event.target)) return
      event.preventDefault()
      advance()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [dialog, advance])

  // «¿Qué hará…?» con el nombre que se ve en el campo: con Ilusión, el del Pokémon que imita (Jose, 17/11/2026).
  const shownPlayer = battle.view ? presentedActive(battle.view.player) : null
  const activePlayerName = shownPlayer ? speciesName(shownPlayer.species, '') : null
  const prompt = canActNow && !forcedSwitch && battle.introPhase === 'done' && activePlayerName ? es.battle.whatWillDo(activePlayerName) : null
  const statusOpen = mode === 'replay' ? replayStatus : touchMode === 'field'
  const note = statusOpen && fieldNote && fieldNote.over === battle.message ? fieldNote.text : null
  // En USUM el menú no tapa el HUD propio con «¿Qué hará…?» (maqueta de combate).
  const message = note ?? runNote ?? (generation === 7 && prompt ? null : prompt ?? battle.message)
  const showNote = (text: string) => setFieldNote({ text, over: battle.message })

  const [gimmick, setGimmick] = useState(null as { request: BattleRequest | null; kind: 'mega' | 'zmove' } | null)
  const activeGimmick = gimmick?.request === menuRequest ? gimmick.kind : null
  const activeRequest = menuRequest?.active?.[0]
  function chooseMove(slot: number) {
    choose({ type: 'move', slot,
      ...(activeGimmick === 'mega' && activeRequest?.canMegaEvo ? { mega: true } : {}),
      ...(activeGimmick === 'zmove' && activeRequest?.canZMove?.[slot - 1] ? { zmove: true } : {}),
    })
    setGimmick(null)
  }

  function chooseSwitch(slot: number) {
    if (forcedSwitch) setAnsweredForcedRequest(menuRequest)
    setTouchChoice({ request: menuRequest, mode: 'main' })
    choose({ type: 'switch', slot })
  }

  const partyReady = useImagesReady(generation === 7 ? [] : PARTY_SCREEN_IMAGES, touchMode === 'switch' || touchMode === 'rival' || replayTeam !== null)
  const partyOpen = touchMode === 'switch' && partyReady && !battle.failed && members.length > 0
  const rivalOpen = touchMode === 'rival' && partyReady && !battle.failed && rivals.length > 0
  const closeToMain = () => setTouchChoice({ request: menuRequest, mode: 'main' })
  const replayPartyOpen = replayTeam === 'player' && partyReady && !battle.failed && members.length > 0
  const replayRivalOpen = replayTeam === 'rival' && partyReady && !battle.failed && rivals.length > 0

  function confirmDialog() {
    const confirmed = dialog
    setDialog(null)
    if (confirmed === 'forfeit') battle.forfeit()
    if (confirmed === 'exit') onExit()
  }

  // RF-111c: mientras dura el oficial, quien pida verlo; la primera solicitud sustituye a los contadores hasta contestarla.
  const { inbox: liveInbox, answer: answerLive } = useLiveInbox(liveApi, mode === 'official' && !ended)
  const liveAsk = liveInbox.pending[0] ?? null

  const rootStyle = {
    '--speed': battle.speed, '--k': scale, '--side-zoom': sideZoom,
    '--side-width': generation === 7 ? `${USUM_SIDE_PANEL_WIDTH}px` : undefined,
    '--side-height': `calc(100dvh - ${reservedHeight + OUTER_MARGIN}px)`,
  } as CSSProperties
  const stageWidth = generation === 7 ? 400 : SCREEN_WIDTH
  const stageHeight = generation === 7 ? (layout === 'stacked' ? USUM_STACKED_HEIGHT : USUM_STAGE_HEIGHT) : STAGE_HEIGHT
  const BattleTopScreen = generation === 7 ? topScreen ?? UsumTopScreen : TopScreen
  const stageStyle = { width: stageWidth * scale, height: stageHeight * scale } as CSSProperties

  return (
    <OverlayTheme.Provider value={generation === 7 ? 'arbol' : undefined}>
    <div data-testid="battle-screen" data-reduced-motion={reducedMotion ? 'true' : undefined} className="bt-root" data-theme={generation === 7 ? 'usum' : undefined} data-campaign={campaign ? 'unova' : undefined} style={rootStyle}>
      <main className="bt" inert={dialog !== null} aria-hidden={dialog !== null ? true : undefined}>
        <h1 className="sr-only">{es.battle.heading}</h1>
        <div ref={layoutRef} className="bt-layout" data-layout={layout}>
          {panels && (
            <div className="bt-side-col" data-side="player">
              <Suspense fallback={null}>
                {sideMembers.length > 0 && <BattleSidePanel key={panelKey} {...(generation === 7 ? { data } : {})} side="player" title={playerLabel === es.battle.you ? es.battle.side.playerTitle : playerLabel} members={sideMembers} boosts={battle.view?.field?.playerActive.boosts ?? null} opponent={rivals.find((member) => member.active) ?? null} chart={data.dex.typeChart} />}
              </Suspense>
              {/* La solicitud de directo, al pie: así no mueve el panel ni su ficha (Jose, 05/11/2026). */}
              {battle.view && liveAsk && <LiveRequestRow nickname={liveAsk} onAnswer={(accept) => answerLive(liveAsk, accept)} />}
            </div>
          )}
          <div className="bt-chrome">
            <div className="bt-chrome-buttons">
              {/* En la campaña no se sale del combate (como en Hoenn): se deja con «Volver a Hoy» y se reanuda. */}
              {!campaign && (
                <button type="button" className="bt-chrome-btn" onClick={() => (mode === 'replay' ? onExit() : setDialog('exit'))}>
                  <ChromeIcon name="exit" />
                  {mode === 'replay' ? es.battle.back : es.battle.exit}
                </button>
              )}
              <button type="button" className="bt-chrome-btn" onClick={() => setDialog('history')}>
                <ChromeIcon name="history" />
                {es.battle.history}
              </button>
              <button type="button" className="bt-chrome-btn" onClick={battle.cycleSpeed}>
                <ChromeIcon name="speed" />
                {es.battle.speed(battle.speed)}
              </button>
              {sound && onSoundChange && (
                <button type="button" className="bt-chrome-btn" onClick={() => setDialog('sound')}>
                  <ChromeIcon name="sound" />
                  {es.battle.sound}
                </button>
              )}
            </div>
            {!panels && battle.view && liveAsk && <LiveRequestRow nickname={liveAsk} onAnswer={(accept) => answerLive(liveAsk, accept)} />}
            {!panels && battle.view && !liveAsk && (
              <div className="bt-counters">
                <RemainingIndicator side={battle.view.player} label={playerLabel} testId="remaining-player" />
                <RemainingIndicator side={battle.view.rival} label={trainer.nameEs} testId="remaining-rival" ballsFirst />
              </div>
            )}
          </div>

          {/* Marco de consola (DS sencilla) en escritorio, solo si cabe sin bajar la escala: carcasa, bisel y bisagra a los lados. */}
          <div className="bt-console" data-frame={frame || undefined}>
          <div className="bt-stage" style={stageStyle}>
            <div
              className="bt-ds"
              style={{ width: stageWidth, height: stageHeight }}
              onClickCapture={(event) => {
                const sound = menuSoundFor(event.target)
                if (sound) {
                  if (campaign) campaign.playSfx(sound)
                  else getAudio().playSfx(sound)
                }
              }}
            >
              <span data-testid="battle-mode" data-mode={campaign ? 'campaign' : tower ? 'tower' : replayBadge ? 'live' : mode} className={`bt-mode bt-mode-${replayBadge ? 'live' : mode}`} role="img" aria-label={campaign ? campaign.modeLabel : towerLabel ?? (replayBadge ? replayBadge.label : mode === 'replay' ? es.battle.modeReplayLabel : es.battle.modeLabel(mode === 'official'))}>
                {campaign ? campaign.modeLabel : towerLabel ?? (replayBadge ? replayBadge.text : mode === 'replay' ? es.battle.modeReplay : mode === 'official' ? es.battle.modeOfficial : es.battle.modePractice)}
              </span>
              {liveInbox.watching > 0 && <LiveWatching count={liveInbox.watching} />}
              <Suspense fallback={<div aria-busy="true" style={{ width: stageWidth, height: stageHeight }} />} >
              {partyOpen && (
                <BattlePartyScreen
                  members={members}
                  data={data}
                  forced={forcedSwitch}
                  enabled={canActNow}
                  onChoose={chooseSwitch}
                  onClose={closeToMain}
                  onRival={forcedSwitchPending ? () => setRivalPeek(menuRequest) : undefined}
                  switchBlocked={forcedSwitch ? null : blockedReason}
                />
              )}
              {rivalOpen && (
                <BattlePartyScreen
                  members={rivals}
                  data={data}
                  forced={false}
                  enabled
                  onChoose={() => {}}
                  onClose={forcedSwitchPending ? () => setRivalPeek(null) : closeToMain}
                  readOnly={{ prompt: es.battle.party.rivalPrompt(trainer.nameEs), label: es.battle.party.rivalLabel }}
                />
              )}
              {(replayPartyOpen || replayRivalOpen) && (
                <BattlePartyScreen
                  members={replayPartyOpen ? members : rivals}
                  data={data}
                  forced={false}
                  enabled
                  onChoose={() => {}}
                  onClose={() => setReplayTeam(null)}
                  readOnly={replayPartyOpen ? { prompt: es.battle.party.playerPrompt, label: es.battle.party.label } : { prompt: es.battle.party.rivalPrompt(trainer.nameEs), label: es.battle.party.rivalLabel }}
                />
              )}
              <div className="bt-underlay" inert={partyOpen || rivalOpen || replayPartyOpen || replayRivalOpen}>
                <Suspense fallback={<section className="usum-top" aria-busy="true" />}><BattleTopScreen spriteBoxes={spriteBoxes} campaign={!!campaign} view={battle.view} data={data} challenge={challenge} introPhase={battle.introPhase} switchAnim={battle.switchAnim} switchStage={battle.switchStage} avatar={avatar} playerName={playerLabel !== es.battle.you ? playerLabel : trainerName} message={message} onAdvance={advance} speed={battle.speed} reducedMotion={reducedMotion} moveFx={reducedMotion ? null : battle.moveFx} /></Suspense>
                {battle.failed ? (
                  <section role="alert" className="bt-touch bt-error" style={{ height: SCREEN_HEIGHT }}>
                    <p>{es.battle.failure}</p>
                    <button type="button" className="btn btn-primary" onClick={campaign?.onRetry ?? onExit}>{campaign?.retryLabel ?? es.battle.backToToday}</button>
                  </section>
                ) : (
                  <>
                  {mode === 'replay' && (
                    <section className="bt-touch bt-replay" style={{ height: SCREEN_HEIGHT }} aria-label={es.battle.modeReplayLabel}>
                      {controls?.(setReplayTeam)}
                      {/* RF-44b: la pastilla y la pantalla «Estado» también en el visor, con el estado del paso que se está viendo. */}
                      {replayStatus && battle.view && <TouchBackground />}
                      <FieldPill weather={battle.view?.weather ?? null} weatherTurns={battle.view?.weatherTurns ?? null} enabled={battle.view !== null} onOpen={() => {
                        setFieldNote(null)
                        setReplayStatus(true)
                      }} />
                      {replayStatus && battle.view && <FieldPanel view={battle.view} names={data.names} onNote={showNote} onBack={() => setReplayStatus(false)} />}
                    </section>
                  )}
                  {mode !== 'replay' && (
                  <BattleTouchScreen
                    {...(generation === 7 ? { data, members: sideMembers, rivals } : {})}
                    mode={touchMode}
                    // En un cambio forzado solo se elige sustituto: mientras la pantalla de equipo carga sus imágenes, Luchar y el resto no
                    // deben poder pulsarse por debajo (un movimiento ahí no es una decisión válida).
                    canAct={canActNow && !forcedSwitchPending}
                    forfeitEnabled={!ended}
                    {...(generation === 7 ? { usumGimmicks: {
                      mega: !!activeRequest?.canMegaEvo,
                      z: !!activeRequest?.canZMove?.some(Boolean),
                      selected: activeGimmick,
                      onToggle: (kind: 'mega' | 'zmove') => setGimmick(activeGimmick === kind ? null : { request: menuRequest, kind }),
                    } } : {})}
                    moves={activeGimmick === 'zmove' ? moves.map(move => activeRequest?.canZMove?.[move.slot - 1]
                      ? { ...move, name: moveNameEs(data.names.moves, activeRequest.canZMove[move.slot - 1]!.move) ?? activeRequest.canZMove[move.slot - 1]!.move }
                      : { ...move, disabledReason: esArbol.zUnavailable }) : moves}
                    switchBlockedReason={blockedReason}
                    onMode={(mode) => {
                      setRunNote(null)
                      if (mode === 'field') setFieldNote(null)
                      setTouchChoice({ request: menuRequest, mode })
                    }}
                    onChooseMove={chooseMove}
                    onForfeit={() => (campaign ? setRunNote(campaign.noRun) : setDialog('forfeit'))}
                    runLabel={campaign?.runLabel}
                    onRival={() => setTouchChoice({ request: menuRequest, mode: 'rival' })}
                    weather={battle.view?.weather ?? null}
                    weatherTurns={battle.view?.weatherTurns ?? null}
                    view={battle.view}
                    names={data.names}
                    onNote={showNote}
                  />
                  )}
                  </>
                )}
              </div>
              </Suspense>
            </div>
          </div>
          </div>
          {panels && (
            <div className="bt-side-col" data-side="rival">
              <Suspense fallback={null}>
                {rivals.length > 0 && <BattleSidePanel key={panelKey} {...(generation === 7 ? { data } : {})} hidePrivate={!!campaign} trainerSpriteId={campaign ? trainer.sprite : undefined} side="rival" title={trainer.nameEs} members={rivals} boosts={battle.view?.field?.rivalActive.boosts ?? null} opponent={sideMembers.find((member) => member.active) ?? null} chart={data.dex.typeChart} />}
              </Suspense>
            </div>
          )}
        </div>
      </main>

      {dialog === 'history' && <HistoryDialog lines={battle.log} onClose={() => setDialog(null)} />}
      {dialog === 'sound' && sound && onSoundChange && (
        <Modal title={es.settings.soundTitle} onClose={() => setDialog(null)} className="settings-dialog">
          <SoundSettings settings={sound} onChange={onSoundChange} showTitle={false} />
        </Modal>
      )}
      {dialog === 'forfeit' && (
        <Dialog
          title={es.battle.forfeitTitle}
          body={tower ? esTower.forfeitBody : mode === 'official' ? es.battle.forfeitBodyOfficial : es.battle.forfeitBody}
          confirmLabel={es.battle.forfeitConfirm}
          cancelLabel={es.battle.cancel}
          onConfirm={confirmDialog}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'exit' && (
        <Dialog
          title={es.battle.exitTitle}
          body={tower ? esTower.exitBody : mode === 'official' ? es.battle.exitBodyOfficial : es.battle.exitBody}
          confirmLabel={es.battle.exitConfirm}
          cancelLabel={es.battle.cancel}
          onConfirm={confirmDialog}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
    </OverlayTheme.Provider>
  )
}
