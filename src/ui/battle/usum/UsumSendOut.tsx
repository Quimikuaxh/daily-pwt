import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { USUM_BALL_ASSETS } from './usumBallAssets'
import { SWITCH_DURATIONS_MS } from '../../../hooks/useBattle'
import { BALL_SFX_MS, switchBallTimes } from '../../../hooks/battleSfx'
import { asset } from './UsumPieces'
import { USUM_INTRO_DURATIONS } from './usumIntroTimings'

export type UsumSendKind = 'rivalSend' | 'playerSend' | 'switch'

/** Comparte el reloj del sonido y del motor: la bola se abre justo al empezar el crecimiento. */
export function usumSendTiming(kind: UsumSendKind) {
  const ball = kind === 'switch' ? switchBallTimes(true) : BALL_SFX_MS[kind]
  return { duration: kind === 'switch' ? SWITCH_DURATIONS_MS.send : USUM_INTRO_DURATIONS[kind], throwAt: ball.throw, openAt: ball.open }
}

function SendBall({ timing, speed }: { timing: ReturnType<typeof usumSendTiming>; speed: number }) {
  const [opening, setOpening] = useState(false)
  const [failed, setFailed] = useState<string[]>([])
  useEffect(() => {
    const timer = setTimeout(() => setOpening(true), timing.openAt / speed)
    return () => clearTimeout(timer)
  }, [timing.openAt, speed])
  const preferred = USUM_BALL_ASSETS[opening ? 'open' : 'spin']
  const src = preferred && !failed.includes(preferred) ? preferred : opening ? null : asset('interfaz/ball')
  return src && <img key={src} className="usum-send-ball" data-opening={opening || undefined} src={src} alt=""
    onError={() => { if (preferred) setFailed(previous => [...previous, preferred]) }} />
}

/** Se anima dentro del encuadre definitivo; ni el recorte X4a ni el lienzo 3D cambian al terminar. */
export function UsumSendOut({ kind, side, children, speed = 1 }: { kind?: UsumSendKind; side: 'front' | 'back'; children: ReactNode; speed?: number }) {
  const timing = kind ? usumSendTiming(kind) : null
  const style = timing ? {
    '--send-throw': `${timing.throwAt}ms`, '--send-flight': `${timing.openAt - timing.throwAt}ms`,
    '--send-open': `${timing.openAt}ms`, '--send-grow': `${timing.duration - timing.openAt}ms`,
  } as CSSProperties : undefined
  return <div className="usum-send-out" data-send={kind} data-side={side} style={style}>
    <div className="usum-appearance">{children}</div>
    {kind && <>
      <SendBall key={kind} timing={timing!} speed={speed} />
      <span className="usum-send-flash" aria-hidden="true" />
    </>}
  </div>
}
