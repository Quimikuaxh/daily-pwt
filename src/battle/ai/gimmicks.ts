import { damageOrZero } from '../damage'
import { moveInfo } from './moveInfo'
import { asDamageSide } from './heuristic'
import type { AiState } from './state'
import type { BattleRequest, Choice } from '../protocol'

/**
 * Megaevolución y movimiento Z del rival en Gen 7 (docs/ARBOL-BATALLA.md §2.3), sobre la acción que ya ha elegido su IA:
 * - megaevoluciona en cuanto puede, como la IA de USUM;
 * - usa el movimiento Z cuando es su mejor opción de daño y debilita al Pokémon del jugador o lo deja por debajo de la mitad de sus PS,
 *   aunque la heurística hubiera elegido otro movimiento, salvo que ese ya lo debilite sin gastar el Z;
 * - si el movimiento elegido es de estado y tiene Z, usa su Z (el efecto Z se suma al que ya quería).
 * Si la IA eligió cambiar, no se toca. Solo existe en Gen 7: la IA del daily PWT queda igual (DEC-98).
 */
export function withGen7Gimmicks(choice: Choice, request: BattleRequest, state: AiState): Choice {
  if (choice.type !== 'move') return choice
  const active = request.active?.[0]
  if (!active) return choice
  const mega = active.canMegaEvo ? { mega: true } : {}
  const chosenId = active.moves[choice.slot - 1]?.id
  if (active.canZMove?.[choice.slot - 1] && chosenId && moveInfo(chosenId, 7).category === 'Status') return { ...choice, ...mega, zmove: true }
  const zSlot = bestZSlot(active, state, chosenId)
  return zSlot === null ? { ...choice, ...mega } : { type: 'move', slot: zSlot, ...mega, zmove: true }
}

function bestZSlot(active: NonNullable<BattleRequest['active']>[number], state: AiState, chosenId: string | undefined): number | null {
  const me = state.self.pokemon[0]
  const foe = state.foe.pokemon[0]
  if (!me || !foe || foe.fainted || !active.canZMove) return null
  const field = { weather: state.weather, generation: 7 as const, terrain: state.terrain }
  // El elegido ya debilita sin gastar el Z: se guarda para otro momento.
  if (chosenId && moveInfo(chosenId, 7).category !== 'Status' && damageOrZero(asDamageSide(me), asDamageSide(foe), chosenId, field).min >= foe.hp) return null
  let best: { slot: number; expected: number; max: number } | null = null
  active.canZMove.forEach((option, index) => {
    const move = active.moves[index]
    if (!option || !move || move.disabled || moveInfo(move.id, 7).category === 'Status') return
    const { min, max } = damageOrZero(asDamageSide(me), asDamageSide(foe), move.id, field, { zmove: true })
    const expected = (min + max) / 2
    if (!best || expected > best.expected) best = { slot: index + 1, expected, max }
  })
  if (!best) return null
  const { slot, expected, max } = best as { slot: number; expected: number; max: number }
  return max >= foe.hp || foe.hp - expected < foe.maxHp / 2 ? slot : null
}
