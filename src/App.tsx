import { dailyModeFor } from './core/dailyMode'
import { ARBOL_LAUNCH_DATE } from './core/launch'
import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps } from 'react'
import { newBattleSeed } from './battle/seed'
import type { Account, Cloud } from './cloud/account'
import { CONNECTING, DISABLED, OFFLINE, isPlayer } from './cloud/state'
import { recordingClient, type ReplayData, type ReplayStep } from './replay/replayData'
import type { BattleClient } from './battle/client'
import type { AiKind, EngineEnd } from './battle/protocol'
import { challengeFor } from './core/challenge'
import type { Challenge, GameData } from './core/types'
import type { ReplayPlan } from './hooks/useBattle'
import { useChallengeDay, useCountdown } from './hooks/useToday'
import { es } from './i18n/es'
import { esCampaign } from './i18n/esCampaign'
import { esTower } from './i18n/esTower'
import { LocalStorageStore } from './storage/localStorageStore'
import { clearSettings, DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from './storage/settings'
import { browserStorage } from './storage/browserStorage'
import { readCampaignSummary } from './storage/campaignSummary'
import { clearWelcome } from './storage/welcomePrompt'
import type { MenuContext } from './ui/menu/AppMenu'
import type { BattleMode, DayRecord, GameStore, VoidReason } from './storage/gameStore'
import { betaAccessOverride, readTestHooks } from './testHooks'
import { getAudio } from './audio/audio'
import { preloadBattleImages } from './ui/battle/preloadAssets'
import { TodayScreen, TodayView } from './ui/today/TodayScreen'
import type { ArbolKit } from './ui/arbol/arbolKitTypes'
import type { ArbolChallenge } from './core/arbol/types'
import { ARBOL_STORAGE_KEY } from './ui/arbol/arbolModel'
import { useBattleScreen } from './ui/battle/battleScreenLoader'
import { onUpdateStatus, reloadForUpdate, updateStatus } from './offline/swUpdate'
import { publishedVersion, shouldReloadFor } from './offline/publishedVersion'
import type { ReplaySource } from './ui/replay/ReplayScreen'
import type { HistoryArt } from './ui/replay/historyArt'
import type { HistoryItem } from './cloud/api'
import { REPLAY_PARAM, replayIdFrom, replayLink } from './ui/replay/replayLink'

// F5: el visor de repeticiones solo hace falta al abrir una (fuera de la ruta crítica, E2E-21).
const ReplayScreen = lazy(() => import('./ui/replay/replayModule').then((module) => ({ default: module.ReplayScreen })))
const LiveScreen = lazy(() => import('./ui/replay/replayModule').then((module) => ({ default: module.LiveScreen })))
// El resultado no hace falta en Hoy. Se precarga al entrar en combate (E2E-21).
const loadResultScreen = () => import('./ui/result/ResultScreen').then((module) => ({ default: module.ResultScreen }))
const ResultScreen = lazy(loadResultScreen)
// Campaña Nuzlocke de Hoenn (D7): aparte, fuera de la ruta crítica del reto diario.
const loadCampaignScreen = () => import('./ui/campaign/CampaignScreen')
const CampaignScreen = lazy(loadCampaignScreen)
// Teselia (DEC-106): su kit va en su propio bloque, también al precargar desde Modos de juego.
const loadUnovaCampaignScreen = () => Promise.all([loadCampaignScreen(), import('./ui/campaign-unova/unovaKit')])
  .then(([screen, { unovaKit }]) => ({ default: (props: ComponentProps<typeof screen.default>) => <screen.default {...props} kit={unovaKit} /> }))
const UnovaCampaignScreen = lazy(loadUnovaCampaignScreen)
const loadTowerScreen = () => import('./ui/battle-tower/TowerScreen')
const TowerScreen = lazy(loadTowerScreen)
// Árbol (ARBOL-BATALLA §2.1): sus datos y su presentación, en un trozo aparte que solo se carga en sus días o en la beta.
let arbolKit: Promise<ArbolKit> | null = null
const loadArbolKit = () => (arbolKit ??= import('./ui/arbol/arbolKit').then((module) => module.createArbolKit()))

type AppProps = {
  data: GameData | null
  createClient: () => BattleClient
  /** Progreso guardado. Por defecto, `localStorage` (si el navegador no lo deja, en memoria). */
  store?: GameStore
  /** Supabase (F4, DEC-63), cargado aparte. Sin él (o `null`), solo local, como antes de F4. */
  cloud?: Promise<Cloud | null> | null
}

/** `recorded`: los pasos del oficial que ha visto la pantalla, para su repetición (F5). */
type Battle = { challenge: Challenge; leadIndex: number; seed: string; client: BattleClient; mode: BattleMode; ai: AiKind; replay?: ReplayPlan; recorded?: () => ReplayStep[]; arbol?: ArbolBattle }

/**
 * Combate del Árbol en el daily común (Jose, 11/12/2026): `challenge` del combate es el contrato del daily (variante `arbol`) y aquí va el
 * reto del Árbol para su presentación. `beta`: antes de la rotación, con su historial aparte y sin cuenta (DEC-121).
 */
type ArbolBattle = { kit: ArbolKit; challenge: ArbolChallenge; beta: boolean }
type ArbolContext = Omit<ArbolBattle, 'challenge'>

/** DEC-16: today -> battle -> result -> (today | battle), sin router. El combate conserva el reto con el que empezó. */
type Screen =
  | { name: 'today'; notice?: string }
  | { name: 'battle'; battle: Battle }
  // `replay`: la del oficial que acaba de terminar (F5, RF-135), y `replaySaved`, su envío (compartir espera a que llegue al servidor).
  | { name: 'result'; challenge: Challenge; leadIndex: number; ended: EngineEnd; mode: BattleMode; replay?: ReplayData; replaySaved?: Promise<void>; arbol?: ArbolBattle }
  // `back`: a qué pantalla se vuelve (Resultado, si se abrió desde ella; si no, Hoy).
  | { name: 'replay'; source: ReplaySource; back?: Screen }
  // Directo (RF-111c): el oficial en curso de un amigo que ha aceptado.
  | { name: 'live'; nickname: string }
  // Campañas Nuzlocke (D7).
  | { name: 'campaign'; region: 'hoenn' | 'unova' }
  | { name: 'tower' }
  | { name: 'arbol'; notice?: string }

const noSubscription = () => () => {}
/** Gimnasios de cada campaña Nuzlocke antes de la Liga (Hoenn y Teselia). */
const CAMPAIGN_GYMS = 8

/**
 * Sprite del rival y equipo de un combate del historial (F5): el reto es determinista, así que sale de la fecha, el rival y la variante con
 * los datos del juego. Si los datos ya no dan ese reto (rival o variante retirados), `null` y el historial va sin dibujos.
 */
/** Especies del equipo del jugador en orden: la huella con la que se empezó el oficial (DEC-129). */
const teamOf = (challenge: Challenge): string[] => challenge.playerTeam.map((member) => member.species)

function historyArtFor(item: HistoryItem, data: GameData | null): HistoryArt | null {
  if (!data) return null
  try {
    const challenge = challengeFor({ date: item.date, trainerId: item.trainerId, variantId: item.variantId }, data)
    return { trainerSprite: challenge.trainer.sprite, team: challenge.playerTeam.map((member) => data.dex.species[member.species]?.spriteId ?? member.species) }
  } catch {
    return null
  }
}

type ArbolTodayProps = Omit<ComponentProps<typeof TodayView<ArbolChallenge>>, 'kit' | 'challenge' | 'countdown' | 'data'> & {
  kit: ArbolKit
  date: string
  beta: boolean
  onHome?: () => void
}

/** Hoy en un día del Árbol (o en la beta): el mismo Hoy del PWT con el reto y las piezas del Árbol. */
function ArbolToday({ kit, date, beta, onHome, ...props }: ArbolTodayProps) {
  const countdown = useCountdown()
  const { challenge, error } = useMemo(() => {
    try {
      return { challenge: kit.challengeFor(date), error: null }
    } catch {
      return { challenge: null, error: es.today.dataError }
    }
  }, [kit, date])
  return <TodayView {...props} kit={kit.today({ beta, onHome })} challenge={challenge} countdown={countdown} error={error} data={kit.data} />
}

export default function App({ data, createClient, store: injectedStore, cloud = null }: AppProps) {
  const [hooks] = useState(() => readTestHooks(window.location.search))
  // Fichero aparte, traído en reposo (E2E-21); si aún no ha llegado al empezar un combate, se pinta al llegar.
  const BattleScreen = useBattleScreen()
  const [localStore] = useState<GameStore>(() => injectedStore ?? new LocalStorageStore(browserStorage()))
  // Historial de la beta del Árbol, aparte del público (DEC-121); deja de usarse con la rotación.
  const [betaStore] = useState<GameStore>(() => new LocalStorageStore(browserStorage(), undefined, ARBOL_STORAGE_KEY))
  // La cuenta (F4) se carga aparte, solo con Supabase configurado (E2E-21); mientras tanto, todo local.
  const [account, setAccount] = useState(null as Account | null)
  const [accountFailed, setAccountFailed] = useState(false)
  const accountState = useSyncExternalStore(account?.subscribe ?? noSubscription, account?.getState ?? (() => (accountFailed ? OFFLINE : cloud ? CONNECTING : DISABLED)))
  const arbolAllowed = betaAccessOverride(window.location.search) ?? (accountState.status === 'signedIn' && accountState.betaModes?.includes('arbol') === true)
  const campaignCloud = account && accountState.status === 'signedIn' ? account.campaign : undefined
  const campaignCloudState = useSyncExternalStore(campaignCloud?.subscribe ?? noSubscription, campaignCloud?.getState ?? (() => null))
  // Con sesión de Google, la caché de la cuenta; si no, el historial de este navegador.
  const store = account && accountState.status === 'signedIn' ? account.store : localStore
  // Nickname del jugador (pancarta VS de sus combates y repeticiones); sin cuenta o sin nombre, sale el del protagonista.
  const nickname = isPlayer(accountState) ? (accountState.nickname ?? undefined) : undefined
  // En la campaña, solo un nombre elegido: con el provisional (entrenador_12345) sale el protagonista de Esmeralda (Jose, 12/11/2026).
  const campaignName = isPlayer(accountState) && accountState.summary?.nicknameChosen ? nickname : undefined
  const [settings, setSettings] = useState<Settings>(() => loadSettings(browserStorage()))
  // Tras «Borrar datos locales» se vuelve a pintar: Hoy relee el historial (vacío) en cada render; Ajustes sigue abierto con su aviso.
  const [, setDataGeneration] = useState(0)
  // Un enlace compartido (`?replay=<id>`, RF-131) abre directamente su repetición.
  const [screen, setScreen] = useState<Screen>(() => {
    // Con expresión regular y no `URLSearchParams`, como `replayIdFrom`: E2E-17 exige que el build de producción no lo lleve.
    if (/[?&]modo=arbol(?:&|$)/.test(window.location.search)) return { name: 'arbol' }
    const id = replayIdFrom(window.location.search)
    return id ? { name: 'replay', source: { kind: 'shared', id } } : { name: 'today' }
  })
  useEffect(() => {
    if (screen.name === 'battle') void loadResultScreen().catch(() => undefined)
  }, [screen.name])
  const [battlesStarted, setBattlesStarted] = useState(0)
  // Comprobación de la versión publicada en curso (Jose, 25/12/2026): un segundo clic mientras dura no empieza otro combate.
  const versionCheckRef = useRef(false)
  const today = useChallengeDay(hooks.date)
  const arbolDay = today >= ARBOL_LAUNCH_DATE && dailyModeFor(today) === 'arbol'
  const arbolBeta = screen.name === 'arbol' && arbolAllowed && today < ARBOL_LAUNCH_DATE
  const arbolToday = arbolBeta || (arbolDay && (screen.name === 'today' || screen.name === 'arbol'))
  const [kit, setKit] = useState(null as ArbolKit | null)
  useEffect(() => {
    if (!arbolToday || kit) return
    let active = true
    loadArbolKit().then((loaded) => active && setKit(loaded))
    return () => {
      active = false
    }
  }, [arbolToday, kit])

  useEffect(() => preloadBattleImages(), [])
  // DEC-129: en Hoy (antes de empezar) la versión nueva de la web entra en cuanto toma el control; en un combate o en otra pantalla, no.
  const onHome = screen.name === 'today' || screen.name === 'arbol'
  useEffect(() => {
    if (!onHome) return
    if (updateStatus() === 'ready') return reloadForUpdate()
    return onUpdateStatus((status) => status === 'ready' && reloadForUpdate())
  }, [onHome])
  // RF-80b: al abrir la web y a medianoche de Madrid, el oficial de un día anterior sin terminar pasa a derrota (en la cuenta lo cierra
  // también el servidor, `close_days`). Si se estaba jugando, se vuelve a Hoy, con el reto nuevo y el aviso.
  useEffect(() => {
    const finishedAt = new Date().toISOString()
    const expired = [...new Set([localStore, store, betaStore])].flatMap((target) => target.expireOfficials(today, finishedAt))
    if (expired.length === 0) return
    const notice = es.today.official.expired(expired[expired.length - 1].challengeNumber)
    // El historial vive en `localStorage` (fuera de React): primero se cierra ahí y, solo si cerró algo (al abrir o a medianoche), se
    // cambia de pantalla. Un render más, una vez al día.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setScreen((current) => {
      if (current.name === 'today') return { name: 'today', notice }
      const stale = current.name === 'battle' && current.battle.mode === 'official' && current.battle.challenge.date < today
      return stale ? { name: 'today', notice } : current
    })
  }, [today, store, localStore, betaStore])
  useEffect(() => {
    if (!cloud) return
    let active = true
    import('./cloud/account').then(
      ({ Account }) => active && setAccount(new Account(cloud, browserStorage(), localStore)),
      () => active && setAccountFailed(true),
    )
    return () => {
      active = false
    }
  }, [cloud, localStore])
  useEffect(() => {
    if (!account) return
    // RF-96b: si la sesión de Google se perdió al abrir la web, se avisa en Hoy.
    void account.start().then(() => {
      if (account.sessionLost) setScreen((current) => (current.name === 'today' ? { name: 'today', notice: es.account.sessionLost } : current))
    })
    // Otro dispositivo pudo jugar mientras tanto; y lo que no se pudo enviar se reintenta al volver la conexión.
    const onVisible = () => document.visibilityState === 'visible' && void account.refresh()
    const onOnline = () => account.retry()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    // RF-98: el oficial de hoy ya estaba empezado en otro dispositivo; el de aquí no cuenta y Hoy enseña el de la cuenta.
    const offConflict = account.onConflict((date) =>
      setScreen((current) => (current.name === 'battle' && current.battle.mode === 'official' && current.battle.challenge.date === date ? { name: 'today', notice: es.today.official.otherDevice } : current)),
    )
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      offConflict()
    }
  }, [account])
  // Animaciones (Ajustes): la regla global de «reducir movimiento» de index.css solo se aplica con «Según el sistema»; «Siempre» la
  // anula y «Nunca» la fuerza.
  useEffect(() => {
    const motion = settings.animations === 'always' ? 'full' : settings.animations === 'never' ? 'reduced' : null
    if (motion) document.documentElement.dataset.motion = motion
    else delete document.documentElement.dataset.motion
  }, [settings.animations])
  // Volumen y silencio de Ajustes, al instante en lo que suene (DEC-57).
  useEffect(() => getAudio().configure({ volume: settings.volume, muted: !settings.sound }), [settings.volume, settings.sound])

  const nowIso = () => new Date().toISOString()

  function changeSettings(next: Settings) {
    setSettings(next)
    saveSettings(browserStorage(), next)
  }

  // La cuenta no usa el registro local como respaldo mientras carga. Un guardado local dañado se conserva sin anunciar progreso.
  const savedCampaign = (() => {
    if (campaignCloud) return campaignCloudState?.status === 'loading' ? null : campaignCloudState?.record?.state ?? null
    return readCampaignSummary(browserStorage())
  })()
  const campaignProgress = (unova: boolean) => {
    if (!savedCampaign || savedCampaign.phase === 'lost' || (savedCampaign.campaign === 'unova-n2b2') !== unova) return undefined
    // Las dos campañas tienen ocho gimnasios antes de la Liga: basta el tramo, sin importar catálogos ni kits en el bloque del reto diario.
    const inLeague = savedCampaign.encounterIndex >= CAMPAIGN_GYMS
    const badges = Math.min(CAMPAIGN_GYMS, savedCampaign.encounterIndex + (savedCampaign.phase === 'won' ? 1 : 0))
    return inLeague ? esCampaign.inProgressLeague : esCampaign.inProgressBadges(badges)
  }

  const menu: MenuContext = {
    trainerName: (trainerId) => data?.trainers.find((trainer) => trainer.id === trainerId)?.nameEs ?? trainerId,
    onWatchReplay: (date) => setScreen({ name: 'replay', source: { kind: 'mine', date } }),
    modes: [
      ...(arbolAllowed && today < ARBOL_LAUNCH_DATE ? [{ id: 'arbol', label: 'Daily Battle Tree (beta)', hint: 'Un combate al día contra un rival del Árbol de Combate de Ultrasol y Ultraluna.', onOpen: () => setScreen({ name: 'arbol' }) }] : []),
      { id: 'nuzlocke-hoenn', label: esCampaign.entry, hint: esCampaign.entryHint, progress: campaignProgress(false), onOpen: () => setScreen({ name: 'campaign', region: 'hoenn' }), prefetch: () => { void loadCampaignScreen() } },
      { id: 'nuzlocke-teselia', label: esCampaign.unovaEntry.entry, hint: esCampaign.unovaEntry.entryHint, progress: campaignProgress(true), onOpen: () => setScreen({ name: 'campaign', region: 'unova' }), prefetch: () => { void loadUnovaCampaignScreen() } },
      { id: 'tower', label: esTower.name, hint: esTower.hint, onOpen: () => setScreen({ name: 'tower' }), prefetch: () => { void loadTowerScreen() } },
    ],
    onWatchFriendReplay: (nickname, date) => setScreen({ name: 'replay', source: { kind: 'friend', nickname, date } }),
    onWatchLive: (nickname) => setScreen({ name: 'live', nickname }),
    historyArt: (item) => {
      if ((item.mode ?? dailyModeFor(item.date)) !== 'arbol') return historyArtFor(item, data)
      // Los días del Árbol salen de su kit (datos de Gen 7, en su trozo diferido): se trae al abrir un historial que los tenga y la lista se
      // vuelve a pintar al llegar (maqueta docs/maquetas/arbol/historial-*.png).
      if (kit) return kit.historyArt(item)
      void loadArbolKit().then(setKit, () => undefined)
      return null
    },
    store,
    account: account ?? undefined,
    accountState,
    settings,
    onSettingsChange: changeSettings,
    onClearData: () => {
      // «Datos locales»: el historial de este navegador y, con sesión, la copia de la cuenta (se vuelve a bajar al recargar).
      localStore.clear()
      if (store !== localStore) store.clear()
      clearSettings(browserStorage())
      clearWelcome(browserStorage())
      setSettings(DEFAULT_SETTINGS)
      setDataGeneration((generation) => generation + 1)
    },
  }

  /** Dónde se guarda un combate: la beta del Árbol, en su historial y sin cuenta; lo demás, en el daily común. */
  const storeFor = (arbol?: ArbolContext): GameStore => (arbol?.beta ? betaStore : store)
  const accountFor = (arbol?: ArbolContext): Account | null => (arbol?.beta ? null : account)
  const homeFor = (arbol?: ArbolContext): { name: 'today' } | { name: 'arbol' } => (arbol?.beta ? { name: 'arbol' } : { name: 'today' })

  /** Cliente del combate; el oficial, con la grabación para su repetición (F5, RF-120). */
  function battleClient(mode: BattleMode): Pick<Battle, 'client' | 'recorded'> {
    if (mode !== 'official') return { client: createClient() }
    const recording = recordingClient(createClient())
    return { client: recording.client, recorded: recording.steps }
  }

  function nextSeed(): string {
    const ordinal = battlesStarted + 1
    setBattlesStarted(ordinal)
    return hooks.seed ? (ordinal === 1 ? hooks.seed : `${hooks.seed}-${ordinal}`) : newBattleSeed()
  }

  /**
   * Antes de empezar, la versión publicada (Jose, 25/12/2026): si la de la red es otra, este Hoy puede ser de la versión anterior y su reto no
   * el de hoy; no se empieza y se recarga. Mientras se comprueba (hasta 3 s), otro clic no hace nada.
   */
  function startBattle(challenge: Challenge, leadIndex: number, mode: BattleMode, arbol?: ArbolBattle) {
    if (versionCheckRef.current) return
    const check = publishedVersion.start()
    if (!check) return startBattleNow(challenge, leadIndex, mode, arbol)
    versionCheckRef.current = true
    void check.then((version) => {
      versionCheckRef.current = false
      if (version.kind !== 'newer' || !shouldReloadFor(version.build)) return startBattleNow(challenge, leadIndex, mode, arbol)
      setScreen({ ...homeFor(arbol), notice: es.today.updating })
      reloadForUpdate()
    })
  }

  function startBattleNow(challenge: Challenge, leadIndex: number, mode: BattleMode, arbol?: ArbolBattle) {
    // DEC-129: con una versión nueva de la web descargándose o ya al mando, este Hoy puede enseñar un equipo que no es el de hoy. No se
    // empieza: se espera en Hoy y se recarga en cuanto la versión nueva toma el control (efecto de `onUpdateStatus`).
    const update = updateStatus()
    if (update !== 'none') {
      setScreen({ ...homeFor(arbol), notice: es.today.updating })
      if (update === 'ready') reloadForUpdate()
      return
    }
    const seed = nextSeed()
    const ai: AiKind = hooks.ai ?? 'heuristic'
    const store = storeFor(arbol)
    const account = accountFor(arbol)
    if (mode === 'official') {
      const entry = {
        ...(arbol ? { mode: 'arbol' as const } : {}),
        date: challenge.date,
        challengeNumber: challenge.number,
        trainerId: challenge.trainer.id,
        variantId: challenge.variant.id,
        dataVersion: challenge.dataVersion,
        startedAt: nowIso(),
        battle: { seed, ai, leadIndex, team: teamOf(challenge) },
      }
      const { record, created } = store.startOfficial(entry)
      // Un segundo intento (otra pestaña, doble clic) no abre otro combate: retoma el que hay o enseña el resultado.
      if (!created) return record.status === 'inProgress' ? resumeOfficial(record, arbol) : setScreen(homeFor(arbol))
      account?.officialStarted(entry, { player: challenge.playerTeam.length, rival: challenge.rivalTeam.length })
    }
    setScreen({ name: 'battle', battle: { challenge, leadIndex, seed, ai, mode, ...battleClient(mode), ...(arbol ? { arbol } : {}) } })
  }

  function abandonUnresumable(record: DayRecord, reason: VoidReason, arbol?: ArbolContext) {
    storeFor(arbol).voidOfficial(record.date, reason, nowIso())
    accountFor(arbol)?.officialVoided(record.date, reason)
    setScreen({ ...homeFor(arbol), notice: es.today.official.resumeFailed })
  }

  function resumeOfficial(record: DayRecord, arbol?: ArbolContext) {
    const saved = record.battle
    if (!saved || (!arbol && !data)) return abandonUnresumable(record, 'corrupt', arbol)
    let challenge: Challenge
    let arbolBattle: ArbolBattle | undefined
    if (arbol) {
      const tree = arbol.kit.fromRecord(record)
      if (!tree) return abandonUnresumable(record, 'dataChanged', arbol)
      challenge = arbol.kit.toChallenge(tree)
      arbolBattle = { ...arbol, challenge: tree }
    } else {
      try {
        challenge = challengeFor({ date: record.date, trainerId: record.trainerId, variantId: record.variantId }, data as GameData)
      } catch {
        return abandonUnresumable(record, 'dataChanged')
      }
    }
    if (challenge.dataVersion !== record.dataVersion || saved.leadIndex >= challenge.playerTeam.length) return abandonUnresumable(record, 'dataChanged', arbol)
    // DEC-129: empezado con otro equipo (una pestaña con la versión anterior de la web): se vuelve a Hoy a elegir otra vez, sin gastar el
    // intento (en la cuenta, `restart_official`).
    if (saved.team && saved.team.join() !== teamOf(challenge).join()) {
      storeFor(arbol).restartOfficial(record.date)
      accountFor(arbol)?.officialRestarted(record.date)
      return setScreen({ ...homeFor(arbol), notice: es.today.official.teamChanged })
    }
    const checkpoint = saved.checkpoint
    const expected = checkpoint && checkpoint.decisions === saved.decisions.length ? checkpoint : null
    setScreen({
      name: 'battle',
      battle: { challenge, leadIndex: saved.leadIndex, seed: saved.seed, ai: saved.ai, mode: 'official', ...battleClient('official'), replay: { decisions: saved.decisions, expected }, ...(arbolBattle ? { arbol: arbolBattle } : {}) },
    })
  }

  if (arbolToday) {
    if (!kit) return <p role="status">{es.app.loadingArbol}</p>
    const beta = arbolBeta
    const context: ArbolContext = { kit, beta }
    const notice = screen.name === 'today' || screen.name === 'arbol' ? screen.notice : undefined
    return (
      <ArbolToday kit={kit} date={today} beta={beta} onHome={beta ? () => setScreen({ name: 'today' }) : undefined}
        menu={menu} store={storeFor(context)} notice={notice}
        onStart={(challenge, leadIndex, mode) => startBattle(kit.toChallenge(challenge), leadIndex, mode, { ...context, challenge })}
        onResume={(record) => resumeOfficial(record, context)} />
    )
  }

  if (screen.name === 'tower' && data) {
    return (
      <Suspense fallback={null}>
        <TowerScreen data={data} playerName={campaignName} createClient={createClient}
          ai={hooks.ai === 'trivial' ? 'trivial' : 'heuristic'} settings={settings} onSettingsChange={changeSettings}
          cloud={accountState.status === 'signedIn' ? account?.tower : undefined} onExit={() => setScreen({ name: 'today' })} />
      </Suspense>
    )
  }

  if (screen.name === 'campaign' && data) {
    return (
      <Suspense fallback={null}>
        {(() => {
          const Screen = screen.region === 'unova' ? UnovaCampaignScreen : CampaignScreen
          return (
            <Screen data={data} playerName={campaignName} onExit={() => setScreen({ name: 'today' })}
              sound={settings} onSoundChange={(sound) => changeSettings({ ...settings, ...sound })}
              cloud={account && accountState.status === 'signedIn' ? account.campaign : undefined} />
          )
        })()}
      </Suspense>
    )
  }

  if (screen.name === 'live' && data && account?.api) {
    return (
      <Suspense fallback={null}>
        <LiveScreen nickname={screen.nickname} api={account.api} data={data} settings={settings} onSoundChange={(sound) => changeSettings({ ...settings, ...sound })} createClient={createClient} onExit={() => setScreen({ name: 'today' })} />
      </Suspense>
    )
  }

  if (screen.name === 'replay' && data) {
    const leaveReplay = () => {
      // Al salir de un enlace compartido se quita `?replay=` de la dirección (recargar lleva a Hoy).
      const url = new URL(window.location.href)
      if (url.searchParams.has(REPLAY_PARAM)) {
        url.searchParams.delete(REPLAY_PARAM)
        window.history.replaceState(null, '', url)
      }
      setScreen(screen.back ?? { name: 'today' })
    }
    const ready = accountState.status !== 'connecting'
    return (
      <Suspense fallback={null}>
        <ReplayScreen source={screen.source} api={account?.api ?? null} ready={ready} ownName={nickname} data={data} settings={settings} onSoundChange={(sound) => changeSettings({ ...settings, ...sound })} onExit={leaveReplay} />
      </Suspense>
    )
  }

  // Aún descargándose (si se empieza a combatir antes de que llegue): nada, un instante, en vez de volver a pintar Hoy.
  if (screen.name === 'battle' && !BattleScreen) return null

  if (screen.name === 'battle' && BattleScreen) {
    const { battle } = screen
    const date = battle.challenge.date
    const official = battle.mode === 'official'
    const { arbol } = battle
    const store = storeFor(arbol)
    const account = accountFor(arbol)
    const Frame = arbol?.kit.BattleFrame ?? Fragment
    return (
      <Frame>
      {/* `BattleScreen` viene del cargador, pero es siempre el mismo componente (se fija una vez al llegar el fichero): no se crea en el render. */}
      {/* eslint-disable-next-line react-hooks/static-components */}
      <BattleScreen
        key={battle.seed}
        trainerName={nickname}
        client={battle.client}
        data={data as GameData}
        challenge={battle.challenge}
        playerLead={battle.leadIndex}
        battleSeed={battle.seed}
        ai={battle.ai}
        mode={battle.mode}
        replay={battle.replay}
        liveApi={official && account && accountState.status === 'signedIn' ? (account.api ?? undefined) : undefined}
        onDecision={official ? (decision) => store.recordDecision(date, decision) : undefined}
        onSettled={
          official
            ? (state) => {
                const decisions = store.getDay(date)?.battle?.decisions ?? []
                store.recordCheckpoint(date, { ...state, decisions: decisions.length })
                account?.turnSettled(date, decisions, state)
              }
            : undefined
        }
        onReplayFailed={official ? () => abandonUnresumable(store.getDay(date) as DayRecord, 'replayFailed') : undefined}
        initialSpeed={settings.speed}
        animations={settings.animations}
        sound={settings}
        onSoundChange={(sound) => changeSettings({ ...settings, ...sound })}
        onSpeedChange={(speed) => changeSettings({ ...settings, speed })}
        onFinish={(ended) => {
          // El oficial cuenta para el día del reto con el que empezó, aunque termine pasada la medianoche (PRD §4.3).
          let replay: ReplayData | undefined
          let replaySaved: Promise<void> | undefined
          if (official) {
            const decisions = store.getDay(date)?.battle?.decisions ?? []
            store.finishOfficial(date, ended, nowIso())
            account?.officialFinished(date, ended, decisions)
            if (battle.recorded) {
              replay = { version: 1, ...(arbol ? { mode: 'arbol' as const } : {}), challenge: battle.challenge, playerLead: battle.leadIndex, battleSeed: battle.seed, ai: battle.ai, steps: battle.recorded(), ended }
              const recorded = replay
              // La compresión se carga aparte (fuera de la ruta crítica, E2E-21).
              if (account) replaySaved = import('./replay/replayCodec').then(({ encodeReplay }) => encodeReplay(recorded)).then((data) => account.replayRecorded(date, data))
              replaySaved?.catch(() => {})
            }
          }
          setScreen({ name: 'result', challenge: battle.challenge, leadIndex: battle.leadIndex, ended, mode: battle.mode, replay, replaySaved, ...(arbol ? { arbol } : {}) })
        }}
        onExit={() => setScreen(homeFor(arbol))}
        {...arbol?.kit.battleProps(arbol.challenge)}
      />
      </Frame>
    )
  }

  if (screen.name === 'result') {
    const { challenge, leadIndex, ended, mode, replay, replaySaved, arbol } = screen
    const playing = accountState.status === 'guest' || accountState.status === 'signedIn'
    const account = accountFor(arbol)
    const Frame = arbol?.kit.today({ beta: arbol.beta }).Frame ?? Fragment
    return (
      <Suspense fallback={null}>
        <Frame>
        <ResultScreen
          replay={
            replay && {
              onWatch: () => setScreen({ name: 'replay', source: { kind: 'local', replay }, back: screen }),
              onShare:
                account && playing && replaySaved
                  ? async () => {
                      await replaySaved
                      return replayLink(await account.shareReplay(challenge.date))
                    }
                  : undefined,
            }
          }
          ended={ended}
          mode={mode}
          store={storeFor(arbol)}
          date={challenge.date}
          menu={menu}
          onBackToToday={() => setScreen(homeFor(arbol))}
          onRematch={() => startBattle(challenge, leadIndex, 'practice', arbol)}
          // El Árbol pone su arte y su jingle de victoria (`arbol-victory`, ARBOL-BATALLA §3.8).
          {...(arbol ? { art: arbol.kit.resultArt(arbol.challenge, ended), victoryMusic: arbol.kit.victoryMusic } : {})}
        />
        </Frame>
      </Suspense>
    )
  }

  return (
    <TodayScreen
      data={data}
      menu={menu}
      store={store}
      notice={screen.name === 'today' ? screen.notice : undefined}
      onStart={startBattle}
      onResume={resumeOfficial}
      dateOverride={hooks.date}
      rivalOverride={hooks.trainer ? { trainerId: hooks.trainer, variantId: hooks.variant } : undefined}
    />
  )
}
