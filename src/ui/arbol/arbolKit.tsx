import { createElement, useId, useState, type ReactNode } from 'react'
import type { EngineEnd } from '../../battle/protocol'
export type { ArbolKit } from './arbolKitTypes'
import { getArbolChallenge } from '../../core/arbol/challenge'
import type { ArbolChallenge } from '../../core/arbol/types'
import type { GameData } from '../../core/types'
import { loadArbolData } from '../../data/arbolData'
import { getAudio } from '../../audio/audio'
import type { AudioIndex } from '../../audio/audioEngine'
import audioIndex from '../../generated/arbol/audio-index.json'
import cries from '../../generated/arbol/cries-index.json'
import descriptions from '../../generated/arbol/descriptions-es.json'
import spriteBoxes from '../../generated/arbol/sprite-boxes.json'
import { esArbol } from '../../i18n/esArbol'
import { es } from '../../i18n/es'
import { challengeOfflineUrls, useCacheChallengeForOffline } from '../../offline/dailyOffline'
import { usePreloadChallengeSprites } from '../battle/preloadAssets'
import { BattleDescriptions } from '../battle/side/BattleDetailCard'
import { arbolBattleSpriteUrls, arbolSummarySprites } from '../battle/usum/arbolSprites3d'
import { UsumPartyScreen } from '../battle/usum/UsumPartyScreen'
import { UsumSidePanel } from '../battle/usum/UsumSidePanel'
import { UsumTopScreen } from '../battle/usum/UsumTopScreen'
import { UsumTouchScreen } from '../battle/usum/UsumTouchScreen'
import { OverlayTheme } from '../common/OverlayTheme'
import type { DayWins } from '../today/RivalSection'
import type { ArbolKit } from './arbolKitTypes'
import { arbolHistoryArt } from './arbolHistoryArt'
import { arbolBattleChallenge, arbolPresentationData, arbolReplayChallenge } from './arbolModel'
import { ArbolSprite, ArbolTeamCard } from './ArbolTeam'
import './arbol.css'

function ArbolRivalSection({ challenge, data, dayWins }: { challenge: ArbolChallenge; data: GameData; dayWins?: DayWins }) {
  const [open, setOpen] = useState(false)
  const headingId = useId()
  const detailsId = useId()
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId}>{esArbol.rivalToday}</h2>
      <div className="arbol-card arbol-rival">
        <div className="arbol-vs"><img src={`${import.meta.env.BASE_URL}ui/usum/vs/${challenge.trainer.id}.png`} alt="" width={300} height={180} /></div>
        <div>
          <h3>{challenge.trainer.nameEs}</h3>
          <p>{challenge.trainer.classEs} · {esArbol.venue}</p>
          {/* Mientras carga, la línea ya ocupa su sitio, como en el PWT. */}
          {dayWins !== undefined && (
            <p data-testid="day-wins" title={es.today.dayWinsHint}>{dayWins === null ? es.today.dayWinsLoading : es.today.dayWins(dayWins.wins, dayWins.players)}</p>
          )}
        </div>
      </div>
      <p>{esArbol.rivalTeam}</p>
      <div className="arbol-rival-team">{challenge.rivalTeam.map(member => <div className="arbol-card" key={member.species}><ArbolSprite member={member} data={data} /><span>{member.nameEs}</span></div>)}</div>
      <button type="button" className="arbol-rival-toggle" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}>{open ? esArbol.hideRivalDetails : esArbol.showRivalDetails}</button>
      {open && <div id={detailsId} className="arbol-team arbol-rival-details">{challenge.rivalTeam.map(member => <ArbolTeamCard key={member.species} member={member} data={data} />)}</div>}
    </section>
  )
}

function ArbolPlayerCard({ set, data, isLead, onChooseLead }: { set: ArbolChallenge['playerTeam'][number]; data: GameData; isLead: boolean; onChooseLead: () => void }) {
  return <ArbolTeamCard member={set} data={data} selected={isLead} onSelect={onChooseLead} />
}

function useArbolAssets(challenge: ArbolChallenge, data: GameData) {
  const presentation = arbolBattleChallenge(challenge)
  usePreloadChallengeSprites(presentation, data)
  // Sin conexión (DEC-123): el reto de hoy, con los sprites 3D del combate y de Datos.
  useCacheChallengeForOffline('arbol', () => [
    ...challengeOfflineUrls(presentation, data, challenge.trainer.music ?? undefined, ARBOL_VICTORY_MUSIC),
    ...arbolBattleSpriteUrls(presentation, data.dex),
    ...[...challenge.playerTeam, ...challenge.rivalTeam].flatMap((member) => arbolSummarySprites(data.dex, member.species).map((sprite) => sprite.url)).filter((url): url is string => url !== null),
  ], challenge)
}

function ArbolFrame({ children }: { children: ReactNode }) {
  return <OverlayTheme.Provider value="arbol"><BattleDescriptions.Provider value={descriptions}><div className="page arbol-page">{children}</div></BattleDescriptions.Provider></OverlayTheme.Provider>
}

function ArbolBattleFrame({ children }: { children: ReactNode }) {
  return <BattleDescriptions.Provider value={descriptions}>{children}</BattleDescriptions.Provider>
}

const base = import.meta.env.BASE_URL

function ResultTitle({ won }: { won: boolean }) {
  return <img src={`${base}ui/usum/interfaz/titulo-${won ? 'victoria' : 'derrota'}.png`} alt={won ? esArbol.victory : esArbol.defeat} width={250} height={54} />
}

function ResultScene({ challenge }: { challenge: ArbolChallenge }) {
  const field = ['rojo', 'azul'].includes(challenge.trainer.id) ? 't2' : 't1'
  return (
    <div className="arbol-result-scene" style={{ backgroundImage: `url(${base}ui/usum/escenario/${field}.png)` }}>
      <img src={`${base}sprites/trainers/arbol/${challenge.trainer.sprite}.png`} alt={challenge.trainer.nameEs} width={120} height={140} />
    </div>
  )
}

function ResultTeam({ challenge, data, ended }: { challenge: ArbolChallenge; data: GameData; ended: EngineEnd }) {
  return (
    <div className="arbol-survivors" aria-label={esArbol.finalTeam}>
      {challenge.playerTeam.map((member, i) => <span key={member.species} data-fainted={ended.playerFainted[i]} aria-label={esArbol.memberStatus(member.nameEs, ended.playerFainted[i])}><ArbolSprite member={member} data={data} /></span>)}
    </div>
  )
}

function resultLead(challenge: ArbolChallenge, ended: EngineEnd): string {
  if (ended.result === 'win') return esArbol.wonAgainst(challenge.trainer.nameEs)
  return ended.reason === 'forfeit' ? esArbol.forfeited : ended.reason === 'turnLimit' ? esArbol.turnLimit : esArbol.lost
}

/** Jingle de victoria del Árbol (Jose, 11/12/2026). */
export const ARBOL_VICTORY_MUSIC = 'arbol-victory'

let registered = false

export function createArbolKit(): ArbolKit {
  const source = loadArbolData()
  const data = arbolPresentationData(source)
  // Los índices de Gen 7 se registran al cargar el modo: ni datos ni audio del Árbol en la ruta crítica del PWT.
  if (!registered) {
    getAudio().register({ ...audioIndex, cries } as Partial<AudioIndex>)
    registered = true
  }
  return {
    source,
    data,
    challengeFor: (date) => getArbolChallenge(date, source),
    toChallenge: arbolReplayChallenge,
    historyArt: (item) => arbolHistoryArt(item, source, data),
    fromRecord: (record) => {
      try {
        const challenge = getArbolChallenge(record.date, source)
        return challenge.trainer.id === record.trainerId && challenge.dataVersion === record.dataVersion ? challenge : null
      } catch {
        return null
      }
    },
    today: ({ beta, onHome }) => ({
      RivalSection: ArbolRivalSection,
      PlayerCard: ArbolPlayerCard,
      useAssets: useArbolAssets,
      playerGridClass: 'arbol-team',
      Frame: ArbolFrame,
      header: { title: esArbol.title, theme: 'arbol', beta: beta ? esArbol.beta : undefined, onHome, homeLabel: esArbol.backToPwt },
    }),
    battleProps: (challenge) => ({
      data,
      challenge: arbolBattleChallenge(challenge),
      topScreen: UsumTopScreen,
      usumScreens: { touch: UsumTouchScreen, party: UsumPartyScreen, side: UsumSidePanel },
      spriteBoxes,
      generation: 7,
      musicOverride: challenge.trainer.music ?? undefined,
    }),
    BattleFrame: ArbolBattleFrame,
    resultArt: (challenge, ended) => ({
      title: createElement(ResultTitle, { won: ended.result === 'win' }),
      scene: createElement(ResultScene, { challenge }),
      lead: resultLead(challenge, ended),
      team: createElement(ResultTeam, { challenge, data, ended }),
    }),
    victoryMusic: ARBOL_VICTORY_MUSIC,
  }
}
