import type { DexData } from '../core/types'

const DEFAULT_BASE_URL = '/'

export type PokemonSide = 'front' | 'back'

/** public/sprites/pokemon/{front,back}/<spriteId>.gif (Showdown gen5ani / gen5ani-back). */
export function pokemonSpriteUrl(dex: DexData, speciesId: string, side: PokemonSide, baseUrl = DEFAULT_BASE_URL): string {
  const species = dex.species[speciesId]
  if (!species) throw new Error(`Especie desconocida para el sprite: ${speciesId}`)
  return `${baseUrl}sprites/${dex.spriteMode === 'arbol' ? 'gen7' : 'pokemon'}/${side}/${species.spriteId}.gif`
}

/** public/sprites/substitute/{front,back}.png: el muñeco del sustituto (Showdown, `substitutes/gen5` y `gen5-back`; `gen:sprites`). */
export const substituteSpriteUrl = (side: PokemonSide, baseUrl = DEFAULT_BASE_URL): string => `${baseUrl}sprites/substitute/${side}.png`

/** public/sprites/trainers/<sprite>.gif (animado N2/B2). */
export const trainerSpriteUrl = (sprite: string, baseUrl = DEFAULT_BASE_URL): string => sprite.startsWith('arbol/') ? `${baseUrl}sprites/trainers/${sprite}.png` : `${baseUrl}sprites/trainers/${sprite}.gif`

/** public/sprites/trainers/<sprite>-vs.png: retrato de la pancarta VS, último fotograma del gif recortado por arriba (`gen:trainer-vs`). */
export const trainerVsSpriteUrl = (sprite: string, baseUrl = DEFAULT_BASE_URL): string => sprite.startsWith('arbol/') ? `${baseUrl}ui/usum/vs/${sprite.slice(6)}.png` : `${baseUrl}sprites/trainers/${sprite}-vs.png`

/** public/sprites/trainers/<sprite>-side.png: sprite de mapa de pie de lado, mirando a la izquierda (`gen:trainer-side`). */
export const trainerSideSpriteUrl = (sprite: string, baseUrl = DEFAULT_BASE_URL): string => sprite.startsWith('arbol/') ? trainerSpriteUrl(sprite, baseUrl) : `${baseUrl}sprites/trainers/${sprite}-side.png`

/** public/sprites/trainers/<sprite>-mini.png (icono pequeño). */
export const trainerMiniSpriteUrl = (sprite: string, baseUrl = DEFAULT_BASE_URL): string => `${baseUrl}sprites/trainers/${sprite}-mini.png`
