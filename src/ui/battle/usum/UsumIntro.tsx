import { useId, type CSSProperties } from 'react'
import type { IntroPhase } from '../../../hooks/useBattle'
import { asset, box } from './UsumPieces'


export function UsumIntro({ phase, trainerId, trainerName, reducedMotion, speed = 1 }: { phase: IntroPhase; trainerId: string; trainerName: string; reducedMotion?: boolean; speed?: number }) {
  const id = useId().replace(/:/g, '')
  if (!['loading', 'vs', 'iris', 'enter'].includes(phase)) return null
  const art = asset(`vs/${trainerId}`)
  const opening = phase === 'enter'
  return <div className="usum-intro" data-phase={phase} data-reduced-motion={reducedMotion || undefined} style={{ '--intro-speed': speed } as CSSProperties}>
    {(phase === 'vs' || phase === 'iris') && <>
      <div className="usum-vs-rays" style={box(0, 0, 400, 240)} />
      <img className="usum-vs-art" src={art} alt={trainerName} width={400} height={240} />
      {phase === 'vs' && !reducedMotion && <div className="usum-vs-silhouette"><img src={art} alt="" width={400} height={240} /></div>}
    </>}
    {phase === 'iris' && <img className="usum-transition-ball" src={asset('interfaz/ball')} alt="" width={24} height={24} />}
    {(phase === 'iris' || opening) && <svg aria-hidden="true" width={400} height={240} className="usum-poke-iris" data-opening={opening || undefined}>
      <defs>
        <mask id={`mask-${id}`}><rect width={400} height={240} fill="white" /><circle cx={200} cy={120} r={240} fill="black" /></mask>
        <clipPath id={`clip-${id}`}><circle cx={200} cy={120} r={240} /></clipPath>
      </defs>
      <rect width={400} height={240} fill="black" mask={`url(#mask-${id})`} />
      <g clipPath={`url(#clip-${id})`}>
        <rect x={-42} y={98.4} width={484} height={43.2} fill="black" />
        <circle cx={200} cy={120} r={64.8} fill="none" stroke="black" strokeWidth={28.8} />
      </g>
    </svg>}
  </div>
}
