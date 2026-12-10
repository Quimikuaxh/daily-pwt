import type { Account } from '../../cloud/account'
import { recordingClient, type ReplayStep } from '../../replay/replayData'
import { OverlayTheme } from '../common/OverlayTheme'
import { useEffect, useMemo, useState } from 'react'
import type { AiKind, EngineEnd } from '../../battle/protocol'
import type { BattleClient } from '../../battle/client'
import { newBattleSeed } from '../../battle/seed'
import { getArbolChallenge } from '../../core/arbol/challenge'
import type { ArbolChallenge } from '../../core/arbol/types'
import { loadArbolData } from '../../data/arbolData'
import { getAudio } from '../../audio/audio'
import type { AudioIndex } from '../../audio/audioEngine'
import audioIndex from '../../generated/arbol/audio-index.json'
import cries from '../../generated/arbol/cries-index.json'
import { TodayHeader } from '../today/TodayHeader'
import type { MenuContext } from '../menu/AppMenu'
import { useCountdown, useChallengeDay } from '../../hooks/useToday'
import type { ReplayPlan } from '../../hooks/useBattle'
import { browserStorage } from '../../storage/browserStorage'
import { LocalStorageStore } from '../../storage/localStorageStore'
import type { BattleMode, GameStore } from '../../storage/gameStore'
import type { Settings } from '../../storage/settings'
import { BattleScreen } from '../battle/BattleScreen'
import { UsumTouchScreen } from '../battle/usum/UsumTouchScreen'
import { UsumPartyScreen } from '../battle/usum/UsumPartyScreen'
import { UsumSidePanel } from '../battle/usum/UsumSidePanel'
import { usePreloadChallengeSprites } from '../battle/preloadAssets'
import { arbolBattleSpriteUrls, arbolSummarySprites } from '../battle/usum/arbolSprites3d'
import { challengeOfflineUrls, useCacheChallengeForOffline } from '../../offline/dailyOffline'
import { UsumTopScreen } from '../battle/usum/UsumTopScreen'
import { arbolBattleChallenge, arbolReplayChallenge, arbolPresentationData, ARBOL_STORAGE_KEY } from './arbolModel'
import { ArbolSprite, ArbolTeamCard } from './ArbolTeam'
import { DetailInspection } from '../common/DetailInspection'
import { ArbolResult } from './ArbolResult'
import { shareTextFor } from '../share/shareText'
import descriptions from '../../generated/arbol/descriptions-es.json'
import { BattleDescriptions } from '../battle/side/BattleDetailCard'
import spriteBoxes from '../../generated/arbol/sprite-boxes.json'
import './arbol.css'
import { esArbol } from '../../i18n/esArbol'

type ArbolAi = Extract<AiKind, 'heuristic' | 'trivial'>

type Props = {
  account?: Account | null
  publicDaily?: boolean
  onReplayRecorded?: (date: string, replay: string) => void
  menu?: MenuContext
  createClient: () => BattleClient
  playerName?: string
  settings: Settings
  ai?: ArbolAi
  dateOverride?: string
  onSettingsChange: (settings: Settings) => void
  onExit: () => void
  /** Store común para el daily público; clave aislada en la beta. */
  store?: GameStore
}
type Session = { challenge: ArbolChallenge; mode: BattleMode; seed: string; lead: number; ai: AiKind; client: BattleClient; replay?: ReplayPlan; recorded?: () => ReplayStep[] }

export default function ArbolScreen({ menu, createClient, playerName, settings, ai = 'heuristic', dateOverride, onSettingsChange, onExit, store: injectedStore, publicDaily = false, account, onReplayRecorded }: Props) {
  const [source] = useState(loadArbolData)
  const data = useMemo(() => arbolPresentationData(source), [source])
  const date = useChallengeDay(dateOverride)
  const countdown = useCountdown()
  const challenge = useMemo(() => getArbolChallenge(date, source), [date, source])
  const presentationChallenge = useMemo(() => arbolBattleChallenge(challenge), [challenge])
  usePreloadChallengeSprites(presentationChallenge, data)
  // Sin conexión (DEC-123): el reto de hoy, con los sprites 3D del combate y de Datos.
  useCacheChallengeForOffline('arbol', () => [
    ...challengeOfflineUrls(presentationChallenge, data, challenge.trainer.music ?? undefined),
    ...arbolBattleSpriteUrls(presentationChallenge, data.dex),
    ...[...challenge.playerTeam, ...challenge.rivalTeam].flatMap((member) => arbolSummarySprites(data.dex, member.species).map((sprite) => sprite.url)).filter((url): url is string => url !== null),
  ], presentationChallenge)
  const [betaStore] = useState(() => injectedStore ?? new LocalStorageStore(browserStorage(), undefined, ARBOL_STORAGE_KEY))
  const store = injectedStore ?? betaStore
  const [lead, setLead] = useState(null as number | null)
  const [openRival, setOpenRival] = useState(false)
  const [session, setSession] = useState(null as Session | null)
  const [result, setResult] = useState(null as { session: Session; end: EngineEnd } | null)
  const [notice, setNotice] = useState(null as string | null)
  const [, refresh] = useState(0)
  const record = store.getDay(date)
  // La beta solo registra sus índices al entrar: ni datos ni audio Gen 7 se añaden a la ruta crítica del PWT.
  useEffect(() => { getAudio().register({ ...audioIndex, cries } as Partial<AudioIndex>) }, [])
  useEffect(() => {
    store.expireOfficials(date, new Date().toISOString())
  }, [date, store])

  useEffect(() => {
    const changed = (event: StorageEvent) => { if (event.key === ARBOL_STORAGE_KEY || event.key === null) refresh(value => value + 1) }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [])

  function start(mode: BattleMode) {
    const now = new Date().toISOString()
    store.expireOfficials(date, now)
    const existing = store.getDay(date)
    if (mode === 'practice' && (!existing || existing.status === 'inProgress')) return
    let next: Omit<Session, 'client'> = { challenge, mode, seed: newBattleSeed(), lead: lead ?? 0, ai }
    if (mode === 'official') {
      if (!existing && lead === null) return
      const entry = { mode: 'arbol' as const, date, challengeNumber: challenge.number, trainerId: challenge.trainer.id,
        variantId: 'arbol', dataVersion: challenge.dataVersion, startedAt: now, battle: { seed: next.seed, ai, leadIndex: next.lead } }
      const { record: saved, created } = store.startOfficial(entry)
      if (created && publicDaily) account?.officialStarted(entry, { player: 6, rival: 6 })
      if (saved.status !== 'inProgress' || !saved.battle) { refresh(value => value + 1); return }
      if (saved.dataVersion !== challenge.dataVersion || saved.trainerId !== challenge.trainer.id || saved.battle.leadIndex >= challenge.playerTeam.length) {
        store.voidOfficial(date, 'dataChanged', now)
        if (publicDaily) account?.officialVoided(date, 'dataChanged')
        setNotice(esArbol.resumeConsumed)
        return
      }
      const battle = saved.battle
      next = { ...next, seed: battle.seed, lead: battle.leadIndex, ai: battle.ai,
        ...(!created ? { replay: { decisions: battle.decisions, expected: battle.checkpoint?.decisions === battle.decisions.length ? battle.checkpoint : null } } : {}) }
    } else if (lead === null) return
    setLead(next.lead)
    setNotice(null)
    setResult(null)
    const recorded = recordingClient(createClient())
    setSession({ ...next, client: recorded.client, recorded: recorded.steps })
  }

  function finish(end: EngineEnd) {
    if (!session) return
    if (session.mode === 'official') {
      store.expireOfficials(date, new Date().toISOString())
      const decisions = store.getDay(session.challenge.date)?.battle?.decisions ?? []
      store.finishOfficial(session.challenge.date, end, new Date().toISOString())
      if (publicDaily) account?.officialFinished(session.challenge.date, end, decisions)
    }
    if (session.mode === 'official' && publicDaily && session.recorded) {
      const replay = { version: 1 as const, mode: 'arbol' as const, challenge: arbolReplayChallenge(session.challenge),
        playerLead: session.lead, battleSeed: session.seed, ai: session.ai, steps: session.recorded(), ended: end }
      void import('../../replay/replayCodec').then(async ({ encodeReplay }) => {
        onReplayRecorded?.(session.challenge.date, await encodeReplay(replay))
      })
    }
    setResult({ session, end })
    setSession(null)
  }

  if (session && !result) {
    const official = session.mode === 'official'
    const battleDate = session.challenge.date
    // A medianoche se cierra el oficial anterior antes de mostrar el nuevo día, como en el PWT.
    if (!official || battleDate === date) return <BattleDescriptions.Provider value={descriptions}><BattleScreen topScreen={UsumTopScreen} usumScreens={{ touch: UsumTouchScreen, party: UsumPartyScreen, side: UsumSidePanel }} key={session.seed} client={session.client} data={data}
      challenge={arbolBattleChallenge(session.challenge)} spriteBoxes={spriteBoxes} generation={7} musicOverride={session.challenge.trainer.music ?? undefined}
      trainerName={playerName} playerLead={session.lead} battleSeed={session.seed} ai={session.ai} mode={session.mode} replay={session.replay}
      initialSpeed={settings.speed} animations={settings.animations} sound={settings}
      onSpeedChange={speed => onSettingsChange({ ...settings, speed })} onSoundChange={sound => onSettingsChange({ ...settings, ...sound })}
      onDecision={official ? decision => store.recordDecision(battleDate, decision) : undefined}
      onSettled={official ? state => {
        const decisions = store.getDay(battleDate)?.battle?.decisions ?? []
        store.recordCheckpoint(battleDate, { ...state, decisions: decisions.length })
        if (publicDaily) account?.turnSettled(battleDate, decisions, state)
      } : undefined}
      onReplayFailed={() => { if (official) { store.voidOfficial(battleDate, 'replayFailed', new Date().toISOString()); if (publicDaily) account?.officialVoided(battleDate, 'replayFailed') } setSession(null); setNotice(esArbol.resumeFailed) }}
      onFinish={finish} onExit={() => setSession(null)} /></BattleDescriptions.Provider>
  }

  const practiceLocked = !record || record.status === 'inProgress'
  return <OverlayTheme.Provider value="arbol"><BattleDescriptions.Provider value={descriptions}><DetailInspection><div className="arbol-page">
    <a className="skip-link" href="#arbol-main">{esArbol.skipToContent}</a>
    <TodayHeader title={esArbol.title} beta={publicDaily ? undefined : esArbol.beta} theme="arbol" challengeNumber={challenge.number} countdown={countdown} date={date} menu={menu} onHome={publicDaily ? undefined : onExit} homeLabel={esArbol.backToPwt} />
    <main id="arbol-main">
      {!publicDaily && <button type="button" className="arbol-back" onClick={onExit}>{esArbol.backToPwt}</button>}
      {notice && <p role="alert">{notice}</p>}
      {!store.persistent && <p role="status">{esArbol.storageWarning}</p>}
      {result ? <ArbolResult challenge={result.session.challenge} data={data} end={result.end} mode={result.session.mode}
        share={result.session.mode === 'official' ? shareTextFor(store.listDays(), result.session.challenge.date) : null}
        onPractice={() => { setResult(null); start('practice') }} onToday={() => setResult(null)} /> : <>
        <section aria-labelledby="arbol-rival-heading"><h2 id="arbol-rival-heading">{esArbol.rivalToday}{' '}<small>· #{challenge.number} · {date}</small></h2>
          <div className="arbol-card arbol-rival"><div className="arbol-vs"><img src={`${import.meta.env.BASE_URL}ui/usum/vs/${challenge.trainer.id}.png`} alt="" width={300} height={180} /></div>
            <div><h3>{challenge.trainer.nameEs}</h3><p>{challenge.trainer.classEs} · {esArbol.venue}</p></div></div>
          <p>{esArbol.rivalTeam}</p><div className="arbol-rival-team">{challenge.rivalTeam.map(member => <div className="arbol-card" key={member.species}><ArbolSprite member={member} data={data} /><span>{member.nameEs}</span></div>)}</div>
          <button type="button" aria-expanded={openRival} aria-controls="arbol-rival-details" onClick={() => setOpenRival(!openRival)}>{openRival ? esArbol.hideRivalDetails : esArbol.showRivalDetails}</button>
          {openRival && <div id="arbol-rival-details" className="arbol-team">{challenge.rivalTeam.map(member => <ArbolTeamCard key={member.species} member={member} data={data} />)}</div>}
        </section>
        <section aria-labelledby="arbol-team-heading"><h2 id="arbol-team-heading">{esArbol.yourTeam}</h2><p>{esArbol.chooseLead}</p>
          <div className="arbol-team">{challenge.playerTeam.map((member, index) => <ArbolTeamCard key={member.species} member={member} data={data} selected={lead === index} onSelect={() => setLead(index)} />)}</div>
        </section>
        <div className="arbol-actions"><button type="button" className="arbol-primary" disabled={record ? record.status !== 'inProgress' : lead === null} onClick={() => start('official')}>
          {esArbol.official}{record?.status === 'inProgress' ? ` · ${esArbol.resume}` : record ? ` · ${record.status === 'won' ? esArbol.victory : record.status === 'lost' ? esArbol.defeat : esArbol.consumed}` : ''}</button>
          <button type="button" disabled={!record || record.status === 'inProgress' || lead === null} aria-describedby={practiceLocked ? 'arbol-practice-hint' : undefined} onClick={() => start('practice')}>{esArbol.practice}</button></div>
        {/* El aviso solo mientras la práctica está cerrada: tras el oficial decía «se abre al terminar…» con la práctica ya abierta. */}
        {practiceLocked && <p id="arbol-practice-hint">{esArbol.practiceHint}</p>}
        <details className="arbol-history"><summary>{esArbol.history}</summary>{store.listDays().length ? <ul>{store.listDays().map(day => <li key={day.date}>{day.date} · {day.mode === 'arbol' ? 'Árbol' : 'PWT'} · #{day.challengeNumber} · {source.trainers.find(trainer => trainer.id === day.trainerId)?.nameEs ?? day.trainerId} · {day.status === 'won' ? esArbol.victory : day.status === 'lost' || (day.status === 'inProgress' && day.date < date) ? esArbol.defeat : day.status === 'inProgress' ? esArbol.inProgress : esArbol.consumed}</li>)}</ul> : <p>{esArbol.emptyHistory}</p>}</details>
      </>}
    </main>
  </div></DetailInspection></BattleDescriptions.Provider></OverlayTheme.Provider>
}
