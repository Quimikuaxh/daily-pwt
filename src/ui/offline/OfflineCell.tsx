import { useState } from 'react'
import { es } from '../../i18n/es'
import { cancelPack, deletePack, downloadPack } from '../../offline/packs'
import { Dialog } from '../common/Dialog'
import { useOfflineStatus } from '../../offline/offlineStatus'
import { useOnline } from '../../offline/useOnline'

const t = es.offline

/** Avión de la columna «Sin conexión». */
const Plane = () => <span className="offline-cell-plane" aria-hidden="true">✈</span>

/**
 * Casilla «Sin conexión» de un modo en Modos de juego (DEC-123, maqueta `docs/maquetas/sin-conexion/`): ✓ si está listo; ⬇ y el tamaño
 * para prepararlo; barra, porcentaje y cancelar mientras descarga. `auto`: el reto diario y el Árbol, que guardan solos el reto de hoy y no
 * llevan botón. En móvil solo iconos y cifras: los textos quedan para el lector de pantalla. Un modo con paquete ya listo se pulsa para
 * borrar la descarga, con confirmación (maqueta `borrar-*.png`). `waiting`: el service worker aún se instala; los botones salen en gris.
 */
export function OfflineCell({ mode, label, auto = false, waiting = false }: { mode: string; label: string; auto?: boolean; waiting?: boolean }) {
  const status = useOfflineStatus(mode)
  const online = useOnline()
  const [confirming, setConfirming] = useState(false)
  if (status.kind === 'ready' && !auto) {
    return (
      <>
        <button type="button" className="btn offline-cell" data-state="ready" disabled={waiting} aria-label={t.removeLabel(label)} onClick={() => setConfirming(true)}>
          <Plane />
          <span className="offline-cell-icon" aria-hidden="true">✓</span>
          <span className="offline-cell-text" aria-hidden="true">{t.ready}</span>
          <span className="offline-cell-remove" aria-hidden="true">
            <span className="offline-cell-text">{t.remove}</span>
            <span className="offline-cell-short">🗑</span>
          </span>
        </button>
        {confirming && (
          <Dialog title={t.removeTitle} body={t.removeBody(label, t.size(status.bytes ?? 0))} confirmLabel={t.removeConfirm} cancelLabel={t.removeCancel}
            onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); void deletePack(mode) }} />
        )}
      </>
    )
  }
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
    <button type="button" className="btn offline-cell" data-state={status.kind} disabled={!online || waiting}
      aria-label={failed ? t.failedLabel(label) : t.prepareLabel(label, size)} onClick={() => void downloadPack(mode)}>
      <Plane />
      <span className="offline-cell-icon" aria-hidden="true">⬇</span>
      <span className="offline-cell-text" aria-hidden="true">{failed ? t.failed : t.prepare}</span>
      <span className="offline-cell-sub" aria-hidden="true">{size}</span>
    </button>
  )
}
