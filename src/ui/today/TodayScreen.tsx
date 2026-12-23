import { useEffect, useId, useState, type ReactNode } from 'react'
import type { CloudApi } from '../../cloud/api'
import { isPlayer, type AccountState } from '../../cloud/state'
import { useToday, type RivalOverride } from '../../hooks/useToday'
import type { Challenge, GameData } from '../../core/types'
import type { TodayChallenge, TodayKit } from './todayKit'
export type { TodayChallenge, TodayKit } from './todayKit'
import type { BattleMode, DayRecord, GameStore } from '../../storage/gameStore'
import { es } from '../../i18n/es'
import { PlayerCard } from './PlayerCard'
import { usePreloadChallengeSprites } from '../battle/preloadAssets'
import { challengeOfflineUrls, useCacheChallengeForOffline } from '../../offline/dailyOffline'
import { RivalSection, type DayWins } from './RivalSection'
import { DetailInspection } from '../common/DetailInspection'
import './todayDetails.css'
import { TodayFooter } from './TodayFooter'
import { TodayHeader } from './TodayHeader'
import type { MenuContext } from '../menu/AppMenu'

type TodayScreenProps = {
  data: GameData | null
  onStart: (challenge: Challenge, leadIndex: number, mode: BattleMode) => void
  /** Reanuda el oficial de hoy en curso (los de días anteriores ya son derrota, RF-80b). */
  onResume?: (record: DayRecord) => void
  /** Progreso guardado: de él sale el estado del botón oficial. Sin él, nada está jugado. */
  store?: GameStore
  /** Aviso en español que deja la pantalla anterior (p. ej. un oficial que no se pudo reanudar). */
  notice?: string | null
  /** Estadísticas, Ayuda y Ajustes de la cabecera. */
  menu?: MenuContext
  /** Solo con los ganchos de prueba (?date=). */
  dateOverride?: string
  /** Solo con los ganchos de prueba (?trainer=&variant=). */
  rivalOverride?: RivalOverride
}

function usePwtAssets(challenge: Challenge, data: GameData) {
  usePreloadChallengeSprites(challenge, data)
  useCacheChallengeForOffline('daily', challengeOfflineUrls.bind(null, challenge, data), challenge)
}

function PwtFrame({ children }: { children: ReactNode }) {
  return <div className="page">{children}</div>
}

export const PWT_TODAY_KIT: TodayKit<Challenge> = { RivalSection, PlayerCard, useAssets: usePwtAssets, playerGridClass: 'player-grid', Frame: PwtFrame }

type TodayContentProps<C extends TodayChallenge> = {
  kit: TodayKit<C>
  challenge: C
  data: GameData
  onStart: (challenge: C, leadIndex: number, mode: BattleMode) => void
  onResume?: TodayScreenProps['onResume']
  store?: GameStore
  dayWins?: DayWins
}

/** Cada cuánto se vuelve a pedir «Victorias de jugadores» mientras se está en Hoy con la pestaña visible (Jose, 23/12/2026). */
export const DAY_WINS_POLL_MS = 60_000

/**
 * «Victorias de jugadores: X/Y» del día bajo el rival (decisión de Jose, 29/10/2026). Solo con la cuenta abierta o abriéndose: sin servicio (o sin
 * Supabase configurado) no se enseña. Se pide al entrar en Hoy, también al volver de un combate; después, cada `DAY_WINS_POLL_MS` con la
 * pestaña visible y al volver a ella (Jose, 23/12/2026). Con la pestaña oculta no se pide.
 */
function useDayWins(api: CloudApi | null, date: string, state: AccountState | undefined): DayWins {
  const [loaded, setLoaded] = useState(null as { date: string; wins: number; players: number } | null)
  useEffect(() => {
    if (!api || !date) return
    let active = true
    const load = () => {
      if (document.visibilityState === 'hidden') return
      api.dayWins(date).then(
        (result) => active && setLoaded({ date, ...result }),
        () => undefined,
      )
    }
    load()
    const timer = setInterval(load, DAY_WINS_POLL_MS)
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [api, date])
  if (!state || !(isPlayer(state) || state.status === 'connecting')) return undefined
  return loaded?.date === date ? { wins: loaded.wins, players: loaded.players } : null
}

function officialStatusText(record: DayRecord | null): string {
  if (record === null) return es.today.official.play
  if (record.status === 'inProgress') return es.today.official.resume
  if (record.status === 'void') return es.today.official.void
  const result = record.status === 'won' ? es.today.official.won : es.today.official.lost
  return result(record.turns ?? 0, record.survivors ?? 0)
}

function TodayContent<C extends TodayChallenge>({ kit, challenge, data, onStart, onResume, store, dayWins }: TodayContentProps<C>) {
  const { RivalSection, PlayerCard } = kit
  kit.useAssets(challenge, data)
  const playerHeadingId = useId()
  const hintId = useId()
  const practiceHintId = useId()
  const [leadIndex, setLeadIndex] = useState(null as number | null)
  const canFight = leadIndex !== null
  const day = store?.getDay(challenge.date) ?? null
  const officialInProgress = day?.status === 'inProgress'
  const officialDone = day !== null && !officialInProgress
  const officialDisabled = officialDone || (!officialInProgress && !canFight)
  // La práctica se abre al terminar el oficial del día (ganado, perdido o anulado; Jose, 31/10/2026). Sin almacén no hay oficial que esperar.
  const practiceLocked = store !== undefined && !officialDone

  return (
    <DetailInspection>
      <RivalSection challenge={challenge} data={data} dayWins={dayWins} />

      <section aria-labelledby={playerHeadingId} className="panel">
        <h2 id={playerHeadingId} className="section-title">{es.today.playerSection}</h2>
        <p className="section-hint">{es.today.playerSectionHint}</p>
        <div className={kit.playerGridClass}>
          {challenge.playerTeam.map((set, index) => (
            <PlayerCard key={`${set.species}-${index}`} set={set} data={data} isLead={leadIndex === index} onChooseLead={() => setLeadIndex(index)} />
          ))}
        </div>
      </section>

      <div className="fight-bar">
        <div className="fight-buttons">
          <button
            type="button"
            className="btn btn-primary btn-fight btn-official"
            data-official-state={day === null ? 'play' : day.status}
            disabled={officialDisabled}
            aria-describedby={officialDisabled && !officialDone ? hintId : undefined}
            onClick={() => {
              if (officialInProgress && day && onResume) onResume(day)
              else if (leadIndex !== null) onStart(challenge, leadIndex, 'official')
            }}
          >
            <span className="btn-fight-title">{es.today.officialFight}</span>
            <span className="btn-fight-status" data-testid="official-status">{officialStatusText(day)}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-fight btn-practice"
            disabled={!canFight || practiceLocked}
            aria-describedby={practiceLocked ? practiceHintId : canFight ? undefined : hintId}
            onClick={() => leadIndex !== null && onStart(challenge, leadIndex, 'practice')}
          >
            {es.today.practiceFight}
          </button>
        </div>
        {!canFight && !officialInProgress && <p id={hintId} className="fight-hint">{es.today.fightHint}</p>}
        {officialDone && <p className="fight-hint">{es.today.official.doneHint}</p>}
        {officialInProgress && <p className="fight-hint">{es.today.official.resumeHint}</p>}
        {practiceLocked && <p id={practiceHintId} className="fight-hint">{es.today.practiceAfterOfficial}</p>}
        {store && !store.persistent && <p className="fight-hint" role="status">{es.today.official.notSaved}</p>}
      </div>
    </DetailInspection>
  )
}

type TodayViewProps<C extends TodayChallenge> = {
  kit: TodayKit<C>
  challenge: C | null
  countdown: string
  error?: string | null
  data: GameData | null
  onStart: (challenge: C, leadIndex: number, mode: BattleMode) => void
  onResume?: TodayScreenProps['onResume']
  store?: GameStore
  notice?: string | null
  menu?: MenuContext
}

/** Hoy de cualquier modo del daily: lo común aquí, lo propio del modo en `kit`. */
export function TodayView<C extends TodayChallenge & { number: number }>({ kit, challenge, countdown, error, data, onStart, onResume, store, notice, menu }: TodayViewProps<C>) {
  const dayWins = useDayWins(menu?.account?.api ?? null, challenge?.date ?? '', menu?.accountState)
  const { Frame, header } = kit
  return (
    <Frame>
      <a href="#main" className="skip-link">{es.app.skipToContent}</a>
      <TodayHeader challengeNumber={challenge?.number ?? null} countdown={countdown} menu={menu} date={challenge?.date} {...header} />
      <main id="main" tabIndex={-1} className="page-main">
        {notice && <p role="alert" className="alert">{notice}</p>}
        {challenge && data ? (
          <TodayContent key={challenge.date} kit={kit} challenge={challenge} data={data} onStart={onStart} onResume={onResume} store={store} dayWins={dayWins} />
        ) : (
          <p role="alert" className="alert">{error ?? es.today.dataError}</p>
        )}
      </main>
      <TodayFooter />
    </Frame>
  )
}

export function TodayScreen({ data, onStart, onResume, store, notice, menu, dateOverride, rivalOverride }: TodayScreenProps) {
  const { challenge, countdown, error } = useToday(data, dateOverride, rivalOverride)
  return <TodayView kit={PWT_TODAY_KIT} challenge={challenge} countdown={countdown} error={error} data={data} onStart={onStart} onResume={onResume} store={store} notice={notice} menu={menu} />
}
