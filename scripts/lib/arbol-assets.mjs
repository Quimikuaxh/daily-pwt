import { readFileSync } from 'node:fs'
import { Dex } from '@pkmn/dex'
import { Generations } from '@pkmn/data'
import { fromRoot } from './paths.mjs'
import { spriteIdOf, toId } from './dex.mjs'
export { spriteIdOf } from './dex.mjs'

export const gen7 = new Generations(Dex).get(7)
export const SHOWDOWN = 'https://play.pokemonshowdown.com'
export const ARBOL_CACHE = fromRoot('scripts', '.cache', 'arbol')
export const ARBOL_GENERATED = fromRoot('src', 'generated', 'arbol')
const ARBOL_RULES = JSON.parse(readFileSync(fromRoot('src', 'core', 'arbol', 'arbol-rules.json'), 'utf8'))

/** Única selección para descarga, índices y validación; megaStone de @pkmn/data es un mapa por especie. */
export function arbolAssetTargets(trainersFile, playerSetsFile) {
  const trainers = trainersFile?.trainers ?? []
  const sets = [...trainers.flatMap((trainer) => trainer.pool ?? []), ...(playerSetsFile?.sets ?? [])]
  const species = new Map()
  for (const set of sets) {
    const entry = gen7.species.get(set.species)
    if (!entry?.exists) throw new Error(`Especie desconocida: ${set.species}`)
    species.set(entry.id, entry)
    const mega = gen7.items.get(set.item)?.megaStone?.[entry.name]
    if (mega) {
      const form = gen7.species.get(mega)
      if (!form?.exists) throw new Error(`Mega desconocida: ${mega}`)
      species.set(form.id, form)
    }
  }
  const spriteIds = [...new Set([...species.values()].map(spriteIdOf))].sort()
  // Las especies prohibidas al jugador (legendarios de los jefes, DEC-131) solo salen en el lado rival:
  // nunca se ven de espaldas, así que no se descarga ni se exige su GIF trasero (Jose, 03/12/2026).
  const baseId = (form) => toId(form.baseSpecies ?? form.name)
  const playerForbidden = new Set([...species.values()].filter((form) => ARBOL_RULES.forbiddenSpecies.includes(baseId(form))).map(spriteIdOf))
  return {
    species: [...species.values()].sort((a, b) => a.num - b.num || a.id.localeCompare(b.id)),
    spriteIds,
    backSpriteIds: spriteIds.filter((id) => !playerForbidden.has(id)),
    itemIds: [...new Set(sets.map((set) => set.item).filter(Boolean))].sort(), trainers,
  }
}

export function loadArbolAssetTargets() {
  return arbolAssetTargets(
    JSON.parse(readFileSync(fromRoot('data', 'arbol', 'trainers.json'), 'utf8')),
    JSON.parse(readFileSync(fromRoot('data', 'arbol', 'player-sets.json'), 'utf8')),
  )
}

/** Las cuatro variantes -gen7 están confirmadas en el encargo; el resto son candidatas, no sustitutos inventados. */
export const TRAINER_CANDIDATES = Object.fromEntries(Object.entries({
  giovanni: 'giovanni', magno: 'maxie-gen6', aquiles: 'archie-usum', helio: 'cyrus', ghechis: 'ghetsis', lysson: 'lysandre', lylia: 'lillie-z', chris: 'sophocles', maximo: 'steven-gen6',
  rojo: 'red-gen7', azul: 'blue-gen7', cintia: 'cynthia-gen7', aza: 'grimsley-gen7',
  sina: 'sina', guzman: 'guzma', francine: 'plumeria', blasco: 'wally', kukui: 'kukui',
  kiawe: 'kiawe', lulu: 'mallow', acromo: 'colress', destra: 'anabel', dexio: 'dexio',
}).map(([id, name]) => [id, `${SHOWDOWN}/sprites/trainers/${name}.png`]))

/** Lee solo pares literales id:número de la tabla de Showdown; nunca ejecuta JavaScript remoto. */
export function parseFormIconIndexes(source) {
  const object = source.match(/(?:BattlePokemonIconIndexes|PokemonIconIndexes)\s*(?::[^=]+)?=\s*\{([\s\S]*?)\n\}/)?.[1]
  if (!object) throw new Error('No se encuentra BattlePokemonIconIndexes en la fuente de Showdown')
  return Object.fromEntries([...object.matchAll(/(?:^|[,\n])\s*['"]?([a-z0-9-]+)['"]?\s*:\s*(\d+(?:\s*\+\s*\d+)*)\s*(?=,|$)/g)].map((match) => [match[1], match[2].split('+').reduce((sum, n) => sum + Number(n.trim()), 0)]))
}
