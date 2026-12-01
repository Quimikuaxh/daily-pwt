import index from '../../../generated/arbol/icon-index.json'
import { box } from './UsumPieces'
/** Hoja Gen 7 publicada: no usa el índice incompleto del PWT para las especies del Árbol. */
export function UsumIcon({ spriteId, x, y, mirror, fainted }: { spriteId: string; x: number; y: number; mirror?: boolean; fainted?: boolean }) {
  const i = (index as { [id: string]: number })[spriteId] ?? 0
  return <span aria-hidden="true" style={{ ...box(x, y, 40, 30), display: 'block', background: `url(${import.meta.env.BASE_URL}ui/usum/pokemonicons-sheet.png) -${i % 12 * 40}px -${Math.floor(i / 12) * 30}px`, transform: mirror ? 'scaleX(-1)' : undefined, opacity: fainted ? .45 : 1 }} />
}
