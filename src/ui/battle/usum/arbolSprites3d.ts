import index from '../../../generated/arbol/sprites3d.json'
import fixedIndex from '../../../generated/arbol/sprites3dFijos.json'
import type { DexData } from '../../../core/types'
import type { BattleChallenge } from '../battleTypes'
import { speciesSprite, trainerSprite } from '../../common/spriteUrls'
import type { Sprite3d } from '../../common/arbolSpritePlacement'

type Side = 'front' | 'back'
// v1 conserva anchor como par; v2 aporta {x,y}, framing y spriteScale > 1.
// La colocación compartida interpreta ambas versiones sin recortar el anclaje.
const sprites: Record<string, Sprite3d> = index
const fixedSprites: Record<string, Sprite3d> = fixedIndex
const url = (name: string) => `${import.meta.env.BASE_URL}sprites/arbol3d/${name}.webp`

/** El índice contiene solo renders publicables; los dudosos y ausentes caen a X4a. */
export function arbolPokemonSprite(dex: DexData, species: string, side: Side) {
  const name = `${species}-${side}`
  const metadata = dex.spriteMode === 'arbol' ? sprites[name] : undefined
  return { url: metadata ? url(name) : speciesSprite(dex, species, side), metadata }
}

export function arbolTrainerSprite(id: string, fallback: string) {
  const metadata = sprites[`${id}-front`]
  return { url: metadata ? url(`${id}-front`) : trainerSprite(fallback), metadata }
}

/** Solo las vistas que utiliza el campo: seis propias, seis rivales y el entrenador. */
export function arbolBattleSpriteUrls(challenge: BattleChallenge, dex: DexData): string[] {
  return [...new Set([
    ...challenge.playerTeam.map(set => arbolPokemonSprite(dex, set.species, 'back').url),
    ...challenge.rivalTeam.map(set => arbolPokemonSprite(dex, set.species, 'front').url),
    arbolTrainerSprite(challenge.trainer.id, challenge.trainer.sprite).url,
  ].filter((src): src is string => !!src))]
}

/** Solo Datos: frontal animado, pose fija y GIF, en ese orden también ante errores. */
export function arbolSummarySprites(dex: DexData, species: string): { url: string | null; metadata?: Sprite3d }[] {
  const name = `${species}-front`
  const candidates: { url: string | null; metadata?: Sprite3d }[] = []
  if (dex.spriteMode === 'arbol') {
    if (sprites[name]) candidates.push({ url: url(name), metadata: sprites[name] })
    if (fixedSprites[name]) candidates.push({ url: `${import.meta.env.BASE_URL}sprites/arbol3d-fijo/${name}.webp`, metadata: fixedSprites[name] })
  }
  candidates.push({ url: speciesSprite(dex, species, 'front') })
  return candidates
}
