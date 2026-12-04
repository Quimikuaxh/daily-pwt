import { useEffect, type CSSProperties } from 'react'
import { es } from '../../i18n/es'
import { Modal } from '../common/Modal'
import { OfflineCell } from '../offline/OfflineCell'
import { useServiceWorkerState } from '../../offline/serviceWorkerReady'
import { checkPack, packModes } from '../../offline/packs'

/** `prefetch`: descarga el código del modo al abrir la ventana (entrar en él no espera a la descarga). */
type Mode = { id: string; label: string; hint: string; progress?: string; onOpen: () => void; prefetch?: () => void }

const base = import.meta.env.BASE_URL

/**
 * Miniatura de cada modo (Jose, 12/11/2026, opción A de `maquetas.html?v=modos-a`): el reto diario, con el escenario del PWT, Máximo,
 * Cintia y el VS; la Nuzlocke de Hoenn, con el mapa de Hoenn y los dos protagonistas (Bruno y Aura); la de Teselia, con el mapa de N2/B2 y
 * Nate y Rosa; la Torre Batalla (Jose, 17/11/2026, opción C), seis líderes en pirámide y Máximo en la cima, sobre el escenario del PWT.
 * Sin miniatura propia, ninguna.
 */
function ModeArt({ id }: { id: string }) {
  if (id === 'arbol') {
    return <span className="modes-art modes-art-arbol" aria-hidden="true">
      {['rojo', 'azul'].map(id => <span key={id}><img src={`${base}ui/usum/vs/${id}.png`} alt="" /></span>)}
    </span>
  }
  if (id === 'daily') {
    return (
      <span className="modes-art modes-art-daily" aria-hidden="true">
        <img src={`${base}ui/battle/pwt-stage.png`} alt="" className="modes-art-bg" />
        <img src={`${base}sprites/trainers/maximo-vs.png`} alt="" className="modes-art-left" />
        <img src={`${base}sprites/trainers/cintia-vs.png`} alt="" className="modes-art-right" />
        <img src={`${base}ui/battle/vs-logo.png`} alt="" className="modes-art-vs" />
      </span>
    )
  }
  if (id === 'nuzlocke-hoenn') {
    return (
      <span className="modes-art" aria-hidden="true">
        <img src={`${base}ui/emerald/mapa-hoenn.png`} alt="" className="modes-art-bg" />
        <img src={`${base}ui/emerald/entrenador-brendan.png`} alt="" className="modes-art-left" />
        <img src={`${base}ui/emerald/entrenador-may.png`} alt="" className="modes-art-right" />
      </span>
    )
  }
  if (id === 'nuzlocke-teselia') {
    return (
      <span className="modes-art" aria-hidden="true">
        <img src={`${base}ui/n2b2/mapa-teselia.png`} alt="" className="modes-art-bg" />
        <img src={`${base}ui/battle/trainers/nate-front.png`} alt="" className="modes-art-left" />
        <img src={`${base}ui/battle/trainers/rosa-front.png`} alt="" className="modes-art-right" />
      </span>
    )
  }
  if (id === 'tower') {
    // De arriba abajo: las filas de atrás se pintan antes y las de delante las tapan, como en un grupo de pie.
    return (
      <span className="modes-art modes-art-tower" aria-hidden="true">
        <img src={`${base}ui/battle/pwt-stage.png`} alt="" className="modes-art-bg" />
        {TOWER_ART.map(({ trainer, row, col }) => (
          <img key={trainer} src={`${base}sprites/trainers/${trainer}-mini.png`} alt="" data-row={row} style={{ '--col': col } as CSSProperties} />
        ))}
      </span>
    )
  }
  return null
}

/** Pirámide de la miniatura de la Torre: fila 3 (cima) con el campeón; 2, 1 y 0 con los líderes. `col` en medias celdas desde el centro. */
const TOWER_ART = [
  { trainer: 'maximo', row: 3, col: 0 },
  { trainer: 'cheren', row: 2, col: 0 },
  { trainer: 'aloe', row: 1, col: -1 },
  { trainer: 'anton', row: 1, col: 1 },
  { trainer: 'brock', row: 0, col: -2 },
  { trainer: 'blanca', row: 0, col: 0 },
  { trainer: 'candela', row: 0, col: 2 },
] as const

/**
 * Modos de juego (Jose, 11/11/2026): el reto diario, que es donde se está, y las campañas Nuzlocke disponibles.
 * Cada modo es un botón con su miniatura y su descripción, uno debajo de otro; el actual va en rojo, como los botones principales
 * (12/11/2026: en vez de
 * «Estás aquí»), y lo dice `aria-current`.
 */
/** Modos que guardan solos su reto del día, sin botón (DEC-123). */
const AUTO_OFFLINE = new Set(['daily', 'arbol'])

/**
 * `offline`: columna «✈ Sin conexión» a la derecha de cada modo (DEC-123). Por defecto sale siempre que pueda haber service worker (build de
 * producción; no en desarrollo ni si el registro falla, como en los e2e que lo bloquean), en gris y sin poder pulsarse mientras se instala
 * (Jose, 04/12/2026: mejor que la ventana se ensanche de golpe al acabar); los tests de componentes la activan a mano.
 */
export function ModesDialog({ modes, onClose, offline: forced }: { modes: readonly Mode[]; onClose: () => void; offline?: boolean }) {
  const sw = useServiceWorkerState()
  const offline = forced ?? sw !== 'unavailable'
  const waiting = forced === undefined && sw === 'pending'
  // Al abrir Modos ya se descarga la campaña: al elegirla salía medio segundo en blanco esperando su código (Jose, 12/11/2026).
  useEffect(() => { modes.forEach((mode) => mode.prefetch?.()) }, [modes])
  // Al abrir, se mira qué modos están ya guardados enteros.
  useEffect(() => {
    if (offline) void packModes().then((ids) => ids.forEach((id) => void checkPack(id)))
  }, [offline])
  const text = es.modes
  const option = (id: string, label: string, hint: string, current: boolean, onClick: () => void, progress?: string) => {
    return (
      <li key={id} className={offline ? 'modes-row' : undefined}>
        <button type="button" className="btn modes-option" aria-current={current ? 'page' : undefined} aria-describedby={`mode-${id}-hint`} onClick={onClick}>
          <ModeArt id={id} />
          <span className="modes-text">
            <span className="modes-label">{label}</span>
            {progress && <span className="settings-hint modes-hint modes-progress">{progress}</span>}
            <span id={`mode-${id}-hint`} className="settings-hint modes-hint">{hint}</span>
          </span>
        </button>
        {offline && <OfflineCell mode={id} label={label} auto={AUTO_OFFLINE.has(id)} waiting={waiting} />}
      </li>
    )
  }
  return (
    <Modal title={text.title} onClose={onClose} className="modes-dialog">
      {offline && <p className="modes-offline-head" aria-hidden="true"><span>✈ {es.offline.column}</span></p>}
      <ul className="modes-list">
        {option('daily', text.daily, text.dailyHint, true, onClose)}
        {modes.map((mode) => option(mode.id, mode.label, mode.hint, false, () => { onClose(); mode.onOpen() }, mode.progress))}
      </ul>
    </Modal>
  )
}
