import { es } from '../../i18n/es'
import { useOnline } from '../../offline/useOnline'

/** Aviso «Sin conexión» junto al logo, solo mientras no hay red (DEC-123). */
export function OfflineBadge() {
  const online = useOnline()
  if (online) return null
  return (
    <span className="offline-badge" role="status" title={es.offline.badgeHint}>
      <span className="offline-badge-dot" aria-hidden="true" />
      {es.offline.badge}
    </span>
  )
}
