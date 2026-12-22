/** Fuentes locales fijadas de los especiales aprobados el 02/12/2026. Sin red ni dependencia de la caché. */
import { readFileSync } from 'node:fs'
import { Teams } from '@pkmn/sim'
import { Dex } from '@pkmn/dex'
import { Generations } from '@pkmn/data'
import { fromRoot } from './paths.mjs'
import { toId } from './dex.mjs'

const gen7 = new Generations(Dex).get(7)
const read = name => readFileSync(fromRoot('data/arbol/raw/specials', name), 'utf8')
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
// Orden de bits de la ROM, distinto del orden de las columnas de Bulbapedia.
const ROM_STATS = ['hp', 'atk', 'def', 'spe', 'spa', 'spd']
export function treeEvs(flags) {
  const selected = ROM_STATS.filter((_, bit) => flags & (1 << bit))
  if (![2, 3].includes(selected.length)) throw new Error(`Banderas EV no previstas: ${flags}`)
  return Object.fromEntries(STATS.map(stat => [stat, selected.includes(stat) ? (selected.length === 2 ? 252 : 170) : 0]))
}
const ROSTER = [
  ['giovanni', 'Giovanni', 'Giovanni', 'M', 'Entrenador'],
  ['chris', 'Chris', 'Sophocles', 'M', 'Capitán'],
  ['lylia', 'Lylia', 'Lillie', 'F', 'Entrenadora'],
  ['magno', 'Magno', 'Maxie', 'M', 'Equipo Magma'],
  ['aquiles', 'Aquiles', 'Archie', 'M', 'Equipo Aqua'],
  ['helio', 'Helio', 'Cyrus', 'M', 'Equipo Galaxia'],
  ['ghechis', 'Ghechis', 'Ghetsis', 'M', 'Equipo Plasma'],
  ['lysson', 'Lysson', 'Lysandre', 'M', 'Team Flare'],
  ['maximo', 'Máximo', 'Steven', 'M', 'Campeón'],
]
const sections = text => Object.fromEntries(text.split(/^## /m).filter(Boolean).map(block => {
  const [name, ...lines] = block.split('\n')
  return [name.trim(), Teams.import(lines.join('\n'))]
}))
const origin = 'Propuesta propia validada con el validador de Showdown en Gen 7 y aprobada por Jose el 02/12/2026; exportación sets-v2.txt / lylia.txt. Las especies compartidas conservan el mismo set con id propio por entrenador.'
// Cambio del 16/12/2026 (DEC-131): Giovanni gana a Mewtwo y Ghechis lleva a Kyurem Blanco en vez de Reshiram o Zekrom.
const LEGENDS_16_12 = {
  kyuremwhite: 'Set de Smogon Gen 7 Ubers (Wallbreaker), una de sus opciones por set; legendario decidido por Jose el 15/12/2026. Pendiente de que Jose revise los sets.',
  mewtwo: 'Propuesta propia del 16/12/2026 a partir de Smogon Gen 7 Ubers, sin megapiedra: Kangaskhan ya la lleva en todos sus sets y solo cabe una por equipo. Legendario decidido por Jose el 15/12/2026. Pendiente de que Jose revise los sets.',
}
/** Equipos tomados del PWT (`data/trainers.json`) con el objeto cambiado en algunos: Máximo, DEC-137. Sin entrenar, como los del PWT. */
const PWT_TEAMS = { maximo: { variant: 'maximo-champions', items: { metagross: 'metagrossite', archeops: 'rockiumz' } } }
function pwtTeam(id) {
  const { variant, items } = PWT_TEAMS[id]
  const { team, sourceUrl } = JSON.parse(readFileSync(fromRoot('data/trainers.json'), 'utf8')).trainers.find(t => t.id === id).variants.find(v => v.id === variant)
  return team.map(({ species, item, abilities, moves, level }) => ({ species, item: items[species] ?? item, abilities, moves, nature: 'serious',
    evs: Object.fromEntries(STATS.map(stat => [stat, 0])), level, source: 'propuesta', verified: false, sourceUrl,
    origin: `Set del PWT (${variant}), sin naturaleza ni EV publicados${items[species] ? `; ${items[species]} en lugar de ${item}` : ''}. Aprobado por Jose el 22/12/2026.` }))
}
export function buildArbolSpecials(music) {
  const tree = JSON.parse(read('tree-sets.json'))
  const raw = JSON.parse(read('tree-sets-raw.json'))
  const proposals = { ...sections(read('sets-v2.txt')), ...sections(read('lylia.txt')) }
  // La fuente local omite las repeticiones: aplicar el reparto expreso de Jose sin inventar sets.
  const shared = { archie: { maxie: ['Mightyena', 'Crobat'] }, cyrus: { maxie: ['Crobat'] }, lysandre: { cyrus: ['Gyarados', 'Honchkrow', 'Houndoom'] } }
  for (const [target, donors] of Object.entries(shared)) for (const [donor, species] of Object.entries(donors)) {
    for (const name of species) if (!proposals[target].some(s => s.species === name)) proposals[target].push(...proposals[donor].filter(s => s.species === name))
  }
  return ROSTER.map(([id, nameEs, nameEn, gender, classEs]) => {
    const pool = []
    const counts = new Map()
    function append(set) {
      const n = (counts.get(set.species) ?? 0) + 1
      counts.set(set.species, n)
      pool.push({ id: `${id}-${set.species}-${n}`, ...set })
    }
    for (const row of tree[id] ?? []) {
      const record = raw[id].sets.find(s => s.setId === row.setId)
      const species = gen7.species.get(row.species)
      if (!species?.exists || (record.form !== 0 && !(record.form === 1 && species.forme === 'Alola'))) throw new Error(`Forma ROM sin resolver: ${id}/${row.setId}`)
      append({ species: species.id, item: toId(row.item), moves: row.moves.map(toId), nature: toId(row.nature),
        evs: treeEvs(record.evFlags), abilities: [...new Set(Object.entries(species.abilities).filter(([slot]) => slot !== 'H').map(([, name]) => toId(name)))],
        level: 50, source: 'tree', verified: true, sourceUrl: 'https://bulbapedia.bulbagarden.net/wiki/List_of_Battle_Tree_Trainers',
        origin: `ROM USUM: a/2/8/2 entrada ${raw[id].treeIndex}; a/2/8/1 set ${row.setId}. EV por banderas; habilidades normales de Gen 7 (sin oculta), como el fallback del importador del Árbol.` })
    }
    for (const set of proposals[id === 'chris' ? id : nameEn.toLowerCase()] ?? []) append({
      species: toId(set.species), item: toId(set.item), abilities: [toId(set.ability)], moves: set.moves.map(toId),
      nature: toId(set.nature), evs: Object.fromEntries(STATS.map(stat => [stat, set.evs?.[stat] ?? 0])),
      level: 50, source: 'propuesta', verified: false, sourceUrl: 'https://play.pokemonshowdown.com/',
      origin: LEGENDS_16_12[toId(set.species)] ?? origin + (id === 'chris' || (id === 'lylia' && ['Lilligant', 'Altaria'].includes(set.species))
        ? ' Actualización aprobada por Jose el 03/12/2026: Lilligant/Altaria para Lylia y Raichu de Alola sin cristal Z para Chris.' : ''),
    })
    if (PWT_TEAMS[id]) pwtTeam(id).forEach(append)
    return { id, nameEs, nameEn, gender, classEs, category: 'special', ivs: 25, sprite: id, music: music[id] ?? null, pool }
  })
}
