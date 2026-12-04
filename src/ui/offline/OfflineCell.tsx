import { es } from '../../i18n/es'
import { cancelPack, downloadPack } from '../../offline/packs'
import { useOfflineStatus } from '../../offline/offlineStatus'
import { useOnline } from '../../offline/useOnline'

const t = es.offline

/** Avión de la columna «Sin conexión». */
const Plane = () => <span className="offline-cell-plane" aria-hidden="true">✈</span>

/**
 * Casilla «Sin conexión» de un modo en Modos de juego (DEC-123, maqueta `docs/maquetas/sin-conexion/`): ✓ si está listo; ⬇ y el tamaño
 * para prepararlo; barra, porcentaje y cancelar mientras descarga. `auto`: el reto diario y el Árbol, que guardan solos el reto de hoy y no
 * llevan botón. En móvil solo iconos y cifras: los textos quedan para el lector de pantalla.
 */
export function OfflineCell({ mode, label, auto = false }: { mode: string; label: string; auto?: boolean }) {
  const status = useOfflineStatus(mode)
  const online = useOnline()
  if (status.kind === 'ready') {
    return (
      <div className="offline-cell" data-state="ready" role="img" aria-label={t.readyLabel(label)}>
        <Plane />
        <span className="offline-cell-icon" aria-hidden="true">✓</span>
        <span className="offline-cell-text" aria-hidden="true">{t.ready}</span>
        {auto && <span className="offline-cell-sub" aria-hidden="true">{t.readyToday}</span>}
      </div>
    )
  }
  if (status.kind === 'downloading') {
    const percent = Math.floor(status.progress * 100)
    return (
      <div className="offline-cell" data-state="downloading">
        <Plane />
        <span className="offline-cell-text">{t.downloading}</span>
        <span className="offline-cell-bar" role="progressbar" aria-label={`${t.downloading} ${label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <span style={{ width: `${percent}%` }} />
        </span>
        <span className="offline-cell-sub" aria-hidden="true">{t.percent(percent)}</span>
        {!auto && (
          <button type="button" className="btn btn-small offline-cell-cancel" aria-label={t.cancelLabel(label)} onClick={() => cancelPack(mode)}>
            <span className="offline-cell-text">{t.cancel}</span>
            <span className="offline-cell-short" aria-hidden="true">✕</span>
          </button>
        )}
      </div>
    )
  }
  if (auto || status.kind === 'unknown') {
    return <div className="offline-cell" data-state="idle" aria-hidden="true"><Plane /></div>
  }
  const size = t.size(status.bytes)
  const failed = status.kind === 'failed'
  return (
    <button type="button" className="btn offline-cell" data-state={status.kind} disabled={!online}
      aria-label={failed ? t.failedLabel(label) : t.prepareLabel(label, size)} onClick={() => void downloadPack(mode)}>
      <Plane />
      <span className="offline-cell-icon" aria-hidden="true">⬇</span>
      <span className="offline-cell-text" aria-hidden="true">{failed ? t.failed : t.prepare}</span>
      <span className="offline-cell-sub" aria-hidden="true">{size}</span>
    </button>
  )
}
