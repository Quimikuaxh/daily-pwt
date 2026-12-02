import type { ComponentProps } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getAudio } from '../../audio/audio'
import type { GameData } from '../../core/types'
import { es } from '../../i18n/es'
import { esReplay } from '../../i18n/esReplay'
import { ReplayClient } from '../../replay/replayClient'
import type { ReplayData } from '../../replay/replayData'
import type { Settings, SoundPrefs } from '../../storage/settings'
import { BattleScreen, type ReplayTeam } from '../battle/BattleScreen'
import './replay.css'

const text = esReplay.viewer
/** Pausa entre turnos con «Reproducir», a x1 (se divide por la velocidad de Ajustes, RF-129). */
const AUTOPLAY_PAUSE_MS = 700

type ReplayViewerProps = {
  battlePresentation?: Pick<ComponentProps<typeof BattleScreen>, 'musicOverride' | 'spriteBoxes'>
  replay: ReplayData
  data: GameData
  settings: Settings
  /**
   * Botón «Sonido» arriba, como en el combate (Jose, 06/11/2026: no solo silenciar la música, también el volumen): la misma ventana de
   * Ajustes (DEC-57) y se guarda en ellos.
   */
  onSoundChange: (sound: SoundPrefs) => void
  onExit: () => void
  /** Solo si la ve quien la compartió (RF-133): «Borrar enlace». */
  onDelete?: () => void
  /** La repetición es de quien la ve: su botón dice «Tu equipo»; si no, «Equipo». */
  own?: boolean
  /**
   * Directo (RF-111c): el oficial de un amigo mientras lo juega. Los pasos van llegando (`replay.steps` crece y `replay.ended` es `null`
   * hasta el final); al ponerse al día, espera el turno siguiente.
   */
  live?: { nickname: string }
  /** De quién es el combate si no es de quien mira (amigo, directo, enlace ajeno): su contador lleva su nickname en vez de «Tú». */
  playerName?: string
  /** Nickname de quien mira, para la pancarta VS de sus propias repeticiones. */
  ownName?: string
}

/**
 * Pasos en los que la repetición se para entre turnos: el principio, el primero de cada turno nuevo (el estado al acabar el anterior) y el
 * último. Un cambio forzado dentro del turno es otro paso del mismo turno: no se para en él.
 */
function restSteps(replay: ReplayData): number[] {
  const last = replay.steps.length - 1
  const rests = [0]
  for (let index = 1; index < last; index++) if (replay.steps[index].view.turn !== replay.steps[index - 1].view.turn) rests.push(index)
  if (last > 0) rests.push(last)
  return rests
}

function nextRestOf(rests: number[], index: number, last: number): number {
  return rests.find((rest) => rest > index) ?? last
}

function previousRestOf(rests: number[], index: number): number {
  return [...rests].reverse().find((rest) => index > rest) ?? 0
}

/** Turno cuyas acciones acaban en el paso `index` (0: el inicio, antes del primero). */
const turnShownAt = (replay: ReplayData, index: number) => (index === 0 ? 0 : replay.steps[index - 1].view.turn)

/**
 * Repetición de un oficial (F5, RF-127 a RF-130): la pantalla de combate alimentada con los pasos grabados (`ReplayClient`), sin menús.
 * Avanzar emite los pasos del turno siguiente, con sus mensajes y animaciones. Ir atrás o saltar vuelve a montar la pantalla en ese paso
 * con el avance rápido de la reanudación (sin animación ni intro). «Reproducir» avanza solo al terminar cada turno.
 */
export function ReplayViewer({ replay, data, settings, onSoundChange, onExit, onDelete, own = true, live, playerName, ownName, battlePresentation }: ReplayViewerProps) {
  const last = replay.steps.length - 1
  // `start`: paso en el que se monta la pantalla; `mount` la vuelve a montar aunque el paso sea el mismo.
  const [position, setPosition] = useState({ start: 0, mount: 0 })
  const [client, setClient] = useState(() => new ReplayClient(replay.steps))
  const [shown, setShown] = useState(0)
  const [busy, setBusy] = useState(true)
  // Empieza reproduciéndose, sin pulsar «Reproducir» (decisión de Jose, 30/10/2026): tras la intro avanza solo turno a turno.
  const [playing, setPlaying] = useState(true)
  // Paso desde el que se está reproduciendo un turno (para el rótulo y para terminarlo al instante); `null` en reposo, en la intro o al saltar.
  const [playingFrom, setPlayingFrom] = useState(null as number | null)
  const targetRef = useRef(0)
  // Paso que la pantalla presenta en el próximo `onSettled`: llegan uno por paso y en orden, y tras montar en `start` el primero es ese.
  // No vale `client.emitted`: «Reproducir» emite de golpe todos los pasos del turno (con un cambio forzado son dos) y la pantalla los va
  // presentando después; contar por lo emitido daba el turno por terminado al presentar el primero.
  const presentedRef = useRef(0)
  // En directo los pasos crecen: los puntos de parada y los pasos del cliente se ponen al día con ellos.
  const rests = useMemo(() => restSteps(replay), [replay])
  useEffect(() => client.extend(replay.steps), [client, replay.steps])
  const nextRest = (index: number) => nextRestOf(rests, index, last)
  const previousRest = (index: number) => previousRestOf(rests, index)

  function seek(step: number) {
    setPlayingFrom(null)
    targetRef.current = step
    presentedRef.current = step
    setShown(step)
    setBusy(true)
    setClient(new ReplayClient(replay.steps))
    setPosition((current) => ({ start: step, mount: current.mount + 1 }))
  }

  /**
   * «Turno siguiente» (RF-128): directo, salta al final del turno siguiente sin animación (como «Turno anterior»). Si «Reproducir» está
   * enseñando un turno, lo termina al instante.
   */
  function forward() {
    if (busy && playingFrom !== null) {
      seek(targetRef.current)
      return
    }
    if (!busy && shown !== last) seek(nextRest(shown))
  }

  /** «Reproducir»: emite los pasos del turno siguiente y la pantalla los presenta en orden, con sus mensajes y animaciones. */
  function playNext() {
    if (busy || shown === last) {
      return
    }
    const target = nextRest(shown)
    targetRef.current = target
    setPlayingFrom(shown)
    setBusy(true)
    while (client.emitted <= target && !client.finished) {
      client.next()
    }
  }

  function settled() {
    const reached = presentedRef.current
    presentedRef.current += 1
    setShown(reached)
    if (reached === targetRef.current) {
      setBusy(false)
      setPlayingFrom(null)
    }
  }

  // Reproducir: al quedar quieta la pantalla, el turno siguiente tras una pausa. `playNext` cambia en cada render; va por ref.
  const playNextRef = useRef(playNext)
  useEffect(() => {
    playNextRef.current = playNext
  })
  useEffect(() => {
    if (!playing || busy || shown === last) return
    const pending = setTimeout(() => playNextRef.current(), AUTOPLAY_PAUSE_MS / settings.speed)
    return () => clearTimeout(pending)
  }, [playing, busy, shown, last, settings.speed])

  // El navegador no deja sonar nada hasta el primer toque: al abrir un enlace la repetición empieza sola y muda, así que se avisa
  // (decisión de Jose, 30/10/2026). Con el sonido apagado en Ajustes no hace falta.
  const [soundLocked, setSoundLocked] = useState(() => !getAudio().isUnlocked())
  useEffect(() => getAudio().onUnlock(() => setSoundLocked(false)), [])

  // La música del rival la arranca la pantalla de combate y sigue entre saltos (cada salto la vuelve a montar); se para al salir del visor.
  useEffect(() => {
    const audio = getAudio()
    return () => {
      audio.setPaused(false)
      audio.stopMusic()
    }
  }, [])

  // Botón «Música» del visor (Jose, 03/11/2026): silencia la música de esta repetición, sin guardarlo; los efectos y los gritos siguen.
  const [musicMuted, setMusicMuted] = useState(false)
  useEffect(() => {
    if (musicMuted) getAudio().stopMusic()
  }, [musicMuted])

  const ended = replay.ended
  const atEnd = shown === last && !busy
  // En pausa (no al llegar al final), el sonido se queda congelado donde iba y sigue al reanudar (Jose, 03/11/2026).
  const userPaused = !playing && !atEnd
  useEffect(() => {
    getAudio().setPaused(userPaused)
  }, [userPaused])
  const turn = busy && playingFrom !== null ? replay.steps[playingFrom].view.turn : turnShownAt(replay, shown)
  const totalTurns = ended?.turns ?? replay.steps[last].view.turn
  return (
    <BattleScreen
      key={position.mount}
      client={client}
      data={data}
      challenge={replay.challenge}
      playerLead={replay.playerLead}
      battleSeed={replay.battleSeed}
      ai={replay.ai}
      {...battlePresentation}
      generation={replay.mode === 'arbol' ? 7 : undefined}
      mode="replay"
      playerLabel={playerName}
      trainerName={ownName}
      // EN DIRECTO hasta enseñar el final; después es una repetición más.
      replayBadge={live && !(ended && atEnd) ? { text: text.liveBadge, label: text.liveBadgeLabel(live.nickname) } : undefined}
      controls={(openTeam) => (
        <ReplayControls
          label={
            live && atEnd && !ended
              ? text.liveWaiting(live.nickname)
              : atEnd
                ? (resultText(replay) ?? text.turnOf(totalTurns, totalTurns))
                : turn === 0
                  ? text.intro
                  : live && !ended
                    ? text.liveTurn(turn)
                    : text.turnOf(turn, totalTurns)
          }
          atStart={shown === 0}
          skippable={busy && playingFrom !== null}
          atEnd={atEnd}
          atLast={shown === last}
          busy={busy}
          playing={playing && !atEnd}
          onStart={() => seek(0)}
          onPrevious={() => seek(previousRest(busy && playingFrom !== null ? playingFrom + 1 : shown))}
          onTogglePlay={() => setPlaying(!playing)}
          onNext={forward}
          onEnd={() => seek(last)}
          onExit={onExit}
          onDelete={onDelete}
          playerTeamLabel={own ? text.ownTeam : text.playerTeam}
          onTeam={openTeam}
          soundHint={soundLocked && settings.sound}
          musicMuted={musicMuted}
          onToggleMusic={() => setMusicMuted(!musicMuted)}
        />
      )}
      // Saltar a un paso: el avance rápido de la reanudación emite y pinta los pasos hasta él, sin animación ni intro.
      replay={position.start > 0 ? { decisions: Array.from({ length: position.start }, () => ({ type: 'move' as const, slot: 1 })), expected: null } : undefined}
      onSettled={settled}
      // «Pausa» a mitad de un turno lo deja quieto en ese mensaje (RF-128); «Reproducir» lo sigue desde ahí.
      paused={!playing && playingFrom !== null}
      onFinish={() => {
        setShown(last)
        setBusy(false)
        setPlaying(false)
        setPlayingFrom(null)
      }}
      initialSpeed={settings.speed}
      animations={settings.animations}
      sound={settings}
      onSoundChange={onSoundChange}
      musicMuted={musicMuted}
      onExit={onExit}
    />
  )
}

/** Resultado del final («Victoria · 23 turnos · 4/6 en pie»), si la repetición tiene final. */
function resultText(replay: ReplayData): string | null {
  const ended = replay.ended
  if (!ended) return null
  return ended.result === 'win' ? es.today.official.won(ended.turns, ended.playerAlive) : es.today.official.lost(ended.turns, ended.playerAlive)
}

type ReplayControlsProps = {
  label: string
  atStart: boolean
  atEnd: boolean
  atLast: boolean
  busy: boolean
  /** Se está reproduciendo un turno: «Turno siguiente» lo termina al instante. */
  skippable: boolean
  playing: boolean
  onStart: () => void
  onPrevious: () => void
  onTogglePlay: () => void
  onNext: () => void
  onEnd: () => void
  onExit: () => void
  onDelete?: () => void
  playerTeamLabel: string
  /** Abre la pantalla de equipo de un bando (decisión de Jose, 29/10/2026: dos botones, el rival entero). */
  onTeam: (side: ReplayTeam) => void
  /** Aún no ha habido ningún toque: el sonido está bloqueado por el navegador. */
  soundHint: boolean
  musicMuted: boolean
  onToggleMusic: () => void
}

/**
 * Iconos en píxel (viewBox de 10 × 10, como los de la cabecera), centrados en su botón. «Turno anterior» y «Al principio» son el espejo de
 * «Turno siguiente» y «Al final»: el mismo dibujo invertido (decisión de Jose, 29/10/2026).
 */
const ICONS = {
  play: 'M3 1h1v8H3zM4 2h1v6H4zM5 3h1v4H5zM6 4h1v2H6z',
  pause: 'M2 1h2v8H2zM6 1h2v8H6z',
  next: 'M1 1h1v8H1zM2 2h1v6H2zM3 3h1v4H3zM4 4h1v2H4zM5 1h1v8H5zM6 2h1v6H6zM7 3h1v4H7zM8 4h1v2H8z',
  end: 'M1 1h1v8H1zM2 2h1v6H2zM3 3h1v4H3zM4 4h1v2H4zM7 1h2v8H7z',
  /** Altavoz con ondas; con una X, la música silenciada (Jose, 03/11/2026: la corchea no se entendía). */
  music: 'M0 3h2v4H0zM2 3h1v4H2zM3 2h1v6H3zM4 1h1v8H4zM6 3h1v1H6zM6 6h1v1H6zM7 4h1v2H7zM8 2h1v1H8zM8 7h1v1H8zM9 3h1v4H9z',
  musicOff: 'M0 3h2v4H0zM2 3h1v4H2zM3 2h1v6H3zM4 1h1v8H4zM6 3h1v1H6zM8 3h1v1H8zM7 4h1v2H7zM6 6h1v1H6zM8 6h1v1H8z',
} as const

const MIRRORED = { previous: 'next', start: 'end' } as const

function ControlIcon({ icon }: { icon: keyof typeof ICONS | keyof typeof MIRRORED }) {
  const mirrored = icon in MIRRORED
  const path = ICONS[mirrored ? MIRRORED[icon as keyof typeof MIRRORED] : (icon as keyof typeof ICONS)]
  return (
    <svg className="rp-icon" viewBox="0 0 10 10" width="20" height="20" aria-hidden="true" shapeRendering="crispEdges">
      <path d={path} fill="currentColor" transform={mirrored ? 'matrix(-1 0 0 1 10 0)' : undefined} />
    </svg>
  )
}

/**
 * Barra de la pantalla táctil (RF-128): al principio y turno anterior a la izquierda, reproducir/pausa en el centro, turno siguiente y al
 * final a la derecha, con el turno que se está viendo o el resultado.
 */
function ReplayControls(props: ReplayControlsProps) {
  return (
    <div className="rp-controls">
      {/* Cualquier toque desbloquea el sonido (también este botón, que no hace nada más). Al desaparecer deja su hueco: los controles no
          se mueven (decisión de Jose, 30/10/2026). */}
      <button type="button" className="rp-sound-hint" data-shown={props.soundHint ? 'true' : undefined} aria-hidden={props.soundHint ? undefined : true} tabIndex={props.soundHint ? undefined : -1}>
        {text.tapForSound}
      </button>
      <button type="button" className="rp-button rp-music" aria-label={text.music} aria-pressed={!props.musicMuted} title={props.musicMuted ? text.musicOff : text.music} onClick={props.onToggleMusic}>
        <ControlIcon icon={props.musicMuted ? 'musicOff' : 'music'} />
      </button>
      <p className="rp-turn" aria-live="polite">{props.label}</p>
      <div className="rp-buttons" role="group" aria-label={text.controls}>
        <div className="rp-group">
          <button type="button" className="rp-button" aria-label={text.start} title={text.start} disabled={props.atStart && !props.busy} onClick={props.onStart}><ControlIcon icon="start" /></button>
          <button type="button" className="rp-button" aria-label={text.previous} title={text.previous} disabled={props.atStart} onClick={props.onPrevious}><ControlIcon icon="previous" /></button>
        </div>
        <button type="button" className="rp-button rp-play" aria-label={props.playing ? text.pause : text.play} title={props.playing ? text.pause : text.play} disabled={props.atEnd} onClick={props.onTogglePlay}>
          <ControlIcon icon={props.playing ? 'pause' : 'play'} />
        </button>
        <div className="rp-group">
          <button type="button" className="rp-button" aria-label={text.next} title={text.next} disabled={(props.busy && !props.skippable) || props.atLast} onClick={props.onNext}><ControlIcon icon="next" /></button>
          <button type="button" className="rp-button" aria-label={text.end} title={text.end} disabled={props.atLast} onClick={props.onEnd}><ControlIcon icon="end" /></button>
        </div>
      </div>
      <div className="rp-actions">
        {/* Rival a la izquierda, Volver en el centro y el equipo del jugador a la derecha (decisión de Jose, 29/10/2026). */}
        <button type="button" className="rp-text-button" onClick={() => props.onTeam('rival')}>{text.rivalTeam}</button>
        <button type="button" className="rp-text-button" onClick={props.onExit}>{es.battle.back}</button>
        <button type="button" className="rp-text-button" onClick={() => props.onTeam('player')}>{props.playerTeamLabel}</button>
        {props.onDelete && <button type="button" className="rp-text-button rp-danger" onClick={props.onDelete}>{text.deleteLink}</button>}
      </div>
    </div>
  )
}
