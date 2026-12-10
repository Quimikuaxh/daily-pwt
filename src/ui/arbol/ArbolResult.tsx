import { useEffect, useState } from 'react'
import type { EngineEnd } from '../../battle/protocol'
import type { ArbolChallenge } from '../../core/arbol/types'
import { msUntilNextChallenge } from '../../core/date'
import type { GameData } from '../../core/types'
import { formatCountdown } from '../../hooks/useToday'
import type { BattleMode } from '../../storage/gameStore'
import { ArbolSprite } from './ArbolTeam'
import { esArbol } from '../../i18n/esArbol'
import { ShareButton } from '../share/ShareButton'

/** `share`: texto de «Copiar» del oficial terminado (el mismo del PWT, con «· Árbol»; Jose, 10/12/2026); en práctica, `null`. */
export function ArbolResult({ challenge, data, end, mode, share = null, onPractice, onToday }: {
  challenge: ArbolChallenge; data: GameData; end: EngineEnd; mode: BattleMode; share?: string | null; onPractice: () => void; onToday: () => void
}) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer) }, [])
  const won = end.result === 'win'
  const title = won ? esArbol.victory : esArbol.defeat
  const base = import.meta.env.BASE_URL
  return <section className="arbol-card arbol-result" data-won={won} aria-labelledby="arbol-result-heading">
    <h2 id="arbol-result-heading"><img src={`${base}ui/usum/interfaz/titulo-${won ? 'victoria' : 'derrota'}.png`} alt={title} width={250} height={54} /></h2>
    <div className="arbol-result-scene" style={{ backgroundImage: `url(${base}ui/usum/escenario/${['rojo', 'azul'].includes(challenge.trainer.id) ? 't2' : 't1'}.png)` }}>
      <img src={`${base}sprites/trainers/arbol/${challenge.trainer.sprite}.png`} alt={challenge.trainer.nameEs} width={120} height={140} />
    </div>
    <p>{won ? esArbol.wonAgainst(challenge.trainer.nameEs) : end.reason === 'forfeit' ? esArbol.forfeited : end.reason === 'turnLimit' ? esArbol.turnLimit : esArbol.lost}</p>
    <div className="arbol-survivors" aria-label={esArbol.finalTeam}>{challenge.playerTeam.map((member, i) => <span key={member.species} data-fainted={end.playerFainted[i]} aria-label={esArbol.memberStatus(member.nameEs, end.playerFainted[i])}><ArbolSprite member={member} data={data} /></span>)}</div>
    <p>{esArbol.resultStats(end.turns, end.playerAlive, end.rivalFainted)}</p>
    <p>{mode === 'official' ? esArbol.officialRecorded : esArbol.practiceFinished}{' '}{esArbol.anotherBattleHint}</p>
    <p>{esArbol.nextChallenge}{' '}<span className="arbol-countdown">{formatCountdown(msUntilNextChallenge(now))}</span></p>
    {share && <ShareButton text={share} />}
    <div className="arbol-actions"><button type="button" className="arbol-primary" onClick={onPractice}>{esArbol.anotherBattle}</button><button type="button" onClick={onToday}>{esArbol.backToToday}</button></div>
  </section>
}
