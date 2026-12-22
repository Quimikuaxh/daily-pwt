import type { HistoryItem } from '../../cloud/api'
import { getArbolChallenge } from '../../core/arbol/challenge'
import type { ArbolGameData } from '../../core/arbol/types'
import type { GameData } from '../../core/types'
import iconIndex from '../../generated/arbol/icon-index.json'
import type { ArbolHistoryArt } from '../replay/historyArt'

/**
 * Encuadre del busto de cada rival en su ilustración del VS (`public/ui/usum/vs/<id>.png`, 400 × 240), en px de la ilustración: centro de la
 * cabeza (`x`) y primera fila con dibujo (`top`). Medido una vez (14/12/2026) sobre la transparencia: la caja del dibujo entre 20 y 70 px por
 * debajo de su borde superior (sin las puntas del pelo); revisado a ojo con los 22 bustos. Un rival nuevo sin entrada se centra en la imagen.
 */
export const BUST: Record<string, [x: number, top: number]> = {
  rojo: [207, 13], azul: [204, 3], destra: [203, 2], acromo: [198, 0], cintia: [215, 8], dexio: [208, 8], aza: [211, 0],
  guzman: [138, 1], kiawe: [178, 1], kukui: [203, 10], lulu: [211, 29], francine: [212, 20], sina: [190, 25], blasco: [188, 27],
  giovanni: [198, 2], magno: [194, 6], aquiles: [198, 6], helio: [205, 5], ghechis: [192, 0], lysson: [202, 0], lylia: [192, 47],
  chris: [206, 44], maximo: [208, 6],
}

/** Dibujos de un día del Árbol en el historial; `null` si los datos ya no dan ese reto (como en el PWT, sin dibujos). */
export function arbolHistoryArt(item: HistoryItem, source: ArbolGameData, data: GameData): ArbolHistoryArt | null {
  try {
    const challenge = getArbolChallenge(item.date, source)
    if (challenge.trainer.id !== item.trainerId) return null
    const [focusX, top] = BUST[challenge.trainer.id] ?? [200, 0]
    const icons = challenge.playerTeam.map((member) => (iconIndex as Record<string, number>)[data.dex.species[member.species]?.spriteId ?? member.species] ?? 0)
    return { kind: 'arbol', name: challenge.trainer.nameEs, vs: `${import.meta.env.BASE_URL}ui/usum/vs/${challenge.trainer.id}.png`, focusX, top, icons }
  } catch {
    return null
  }
}
