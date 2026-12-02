import type { ArbolChallenge, ArbolGameData } from '../../core/arbol/types'
import type { Challenge, GameData } from '../../core/types'
import type { BattleChallenge } from '../battle/battleTypes'
import { STORAGE_KEY } from '../../storage/localStorageStore'

export const ARBOL_STORAGE_KEY = `${STORAGE_KEY}:arbol`

/** Adapta los datos compartidos de presentación sin convertir los rivales del Árbol en rivales del generador PWT. */
export function arbolPresentationData(data: ArbolGameData): GameData {
  return { ...data, trainers: [], dex: { ...data.dex, spriteMode: 'arbol' } }
}

/** La presentación provisional N2/B2 necesita categoría y región; la generación del reto conserva su contrato propio. */
export function arbolBattleChallenge(challenge: ArbolChallenge): BattleChallenge {
  return { ...challenge, trainer: { ...challenge.trainer, sprite: `arbol/${challenge.trainer.sprite}`,
    category: challenge.trainer.category === 'legend' ? 'champion' : 'leader', region: null } }
}

/** Contrato completo para repeticiones y directo, además del adaptador visual. */
export function arbolReplayChallenge(challenge: ArbolChallenge): Challenge {
  const visual = arbolBattleChallenge(challenge)
  return { ...challenge, trainer: visual.trainer, variant: { id: 'arbol', sourceTournament: 'Battle Tree', sourceUrl: '' } }
}
