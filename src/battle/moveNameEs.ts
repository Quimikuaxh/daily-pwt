import { toId } from '../core/id'

/**
 * Nombre en español de un movimiento tal como lo escribe el simulador. Los movimientos Z de estado llegan como «Z-Dragon Dance» (en la
 * petición y en el registro) y no tienen entrada propia: en USUM se llaman «Z-» y el nombre del movimiento base («Z-Danza Dragón»).
 * Los Z de ataque («Devastating Drake») sí la tienen.
 */
export function moveNameEs(moves: Readonly<Record<string, string>>, name: string | undefined): string | undefined {
  if (!name) return undefined
  const own = moves[toId(name)]
  if (own) return own
  const base = /^Z-(.+)$/.exec(name)?.[1]
  const baseName = base ? moves[toId(base)] : undefined
  return baseName ? `Z-${baseName}` : undefined
}
