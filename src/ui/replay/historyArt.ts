/** Lo que pinta cada combate del historial (F5): el sprite del rival (`sprite` de sus datos) y los `spriteId` del equipo del jugador. */
export type PwtHistoryArt = { trainerSprite: string; team: string[] }

/**
 * Un día del Árbol (maqueta `docs/maquetas/arbol/historial-*.png`, Jose, 14/12/2026): sus rivales no tienen sprite de mapa, así que va el
 * busto recortado de su ilustración del VS (400 × 240, a la mitad) centrado en `focusX` y desde `top` (px de la ilustración), y el equipo con
 * los iconos de Gen 7 del combate USUM (`icons`: posiciones en su hoja). Su nombre no está en los datos del PWT.
 */
export type ArbolHistoryArt = { kind: 'arbol'; name: string; vs: string; focusX: number; top: number; icons: number[] }

export type HistoryArt = PwtHistoryArt | ArbolHistoryArt

export const isArbolArt = (art: HistoryArt): art is ArbolHistoryArt => 'kind' in art && art.kind === 'arbol'
