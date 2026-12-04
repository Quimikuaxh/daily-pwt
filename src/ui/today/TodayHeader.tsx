import { es } from '../../i18n/es'
import { AppMenu, type MenuContext } from '../menu/AppMenu'
import { OfflineBadge } from '../offline/OfflineBadge'

type TodayHeaderProps = { challengeNumber: number | null; countdown: string; menu?: MenuContext; date?: string; title?: string; beta?: string; theme?: 'arbol'; onHome?: () => void; homeLabel?: string }

export function TodayHeader({ challengeNumber, countdown, menu, date, title = es.app.name, beta, theme, onHome, homeLabel }: TodayHeaderProps) {
  return (
    <header className="today-header" data-theme={theme}>
      <div className="today-header-inner">
        <div className="logo-area">
          <h1 className="logo" translate="no">
            {onHome ? <button className="logo-home" type="button" onClick={onHome} aria-label={homeLabel} title={homeLabel}><span className="logo-ball" aria-hidden="true" /></button> : <span className="logo-ball" aria-hidden="true" />}
            <span className="logo-text">{title}</span>{beta && <small className="logo-beta"> {beta}</small>}
          </h1>
          <OfflineBadge />
        </div>
        <div className="today-header-info">
          {challengeNumber !== null && <p className="challenge-number">{es.today.challengeNumber(challengeNumber)}</p>}
          <p className="countdown">
            <span className="countdown-label">{es.today.nextChallengeIn}</span>{' '}
            <time className="plate countdown-value">{countdown}</time>
          </p>
        </div>
        {menu && date && <AppMenu {...menu} today={date} welcome={!theme} headerVariant={theme} />}
      </div>
    </header>
  )
}
