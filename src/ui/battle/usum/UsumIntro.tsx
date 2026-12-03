import type { CSSProperties } from 'react'
import type { IntroPhase } from '../../../hooks/useBattle'
import { USUM_INTRO_DURATIONS } from './usumIntroTimings'
import { asset, box } from './UsumPieces'


export function UsumIntro({ phase, trainerId, trainerName, reducedMotion, speed = 1 }: { phase: IntroPhase; trainerId: string; trainerName: string; reducedMotion?: boolean; speed?: number }) {
  if (!['loading', 'vs', 'iris', 'enter'].includes(phase)) return null
  const art = asset(`vs/${trainerId}`)
  const opening = phase === 'enter'
  return <div className="usum-intro" data-phase={phase} data-reduced-motion={reducedMotion || undefined} style={{ '--intro-speed': speed, '--intro-reveal': `${USUM_INTRO_DURATIONS.enter}ms` } as CSSProperties}>
    {(phase === 'vs' || phase === 'iris') && <>
      <div className="usum-vs-rays" style={box(0, 0, 400, 240)} />
      <img className="usum-vs-art" src={art} alt={trainerName} width={400} height={240} />
      {phase === 'vs' && !reducedMotion && <div className="usum-vs-silhouette"><img src={art} alt="" width={400} height={240} /></div>}
    </>}
    {(phase === 'iris' || opening) && <svg aria-hidden="true" width={400} height={240} className="usum-poke-iris" data-opening={opening || undefined}>
      {/* Un solo grupo visible anima la silueta. No transforma defs, máscaras ni recortes. Sin bola en el centro (Jose, 01/12/2026). */}
      <g className="usum-iris-shape">
        {/* Exterior de ±120 000: a escala mínima (0,002) sigue cubriendo los 400 × 240. Con ±1 000 000 la GPU del móvil dejaba ver la
            costura entre los dos triángulos del rectángulo como una línea diagonal sobre el negro (Jose, 03/12/2026). Sin suavizado, no hay costura. */}
        <path fill="black" fillRule="evenodd" shapeRendering="crispEdges" d="M -120000 -120000 H 120000 V 120000 H -120000 Z
          M -39.026 98.4 A 240 240 0 0 1 439.026 98.4 L 276.198 98.4 A 79.2 79.2 0 0 0 123.802 98.4 Z
          M -39.026 141.6 A 240 240 0 0 0 439.026 141.6 L 276.198 141.6 A 79.2 79.2 0 0 1 123.802 141.6 Z
          M 250.4 120 A 50.4 50.4 0 1 1 149.6 120 A 50.4 50.4 0 1 1 250.4 120 Z" />
      </g>
    </svg>}
  </div>
}
