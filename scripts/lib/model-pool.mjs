/** Especies del pool y formas de combate Gen 7; sin red ni recursos de ROM. */
import { Dex } from '@pkmn/sim'
import { readFileSync } from 'node:fs'
import { fromRoot } from './paths.mjs'
import { isMain } from './cli.mjs'

export function poolRequirements(trainers, sets) {
  const dex = Dex.mod('gen7'), rows = new Map()
  function add(id, side, reason) {
    const species = dex.species.get(id)
    if (!species.exists || species.gen > 7) throw new Error(`Especie ajena a USUM: ${id}`)
    if (!rows.has(species.id)) rows.set(species.id, { id: species.id, kind: 'pokemon', sides: [], reasons: [] })
    const row = rows.get(species.id)
    if (!row.sides.includes(side)) row.sides.push(side)
    if (!row.reasons.includes(reason)) row.reasons.push(reason)
  }
  for (const [pool, side] of [[trainers.flatMap(t => t.pool), 'front'], [sets, 'back']]) {
    for (const set of pool) {
      add(set.species, side, 'pool')
      const item = dex.items.get(set.item)
      for (const [base, form] of Object.entries(item.megaStone || {})) {
        if (dex.species.get(base).id === set.species) add(form, side, 'megaStone')
      }
      // Cambios de forma por habilidad o movimiento, incluidos los estados de espera.
      const species = dex.species.get(set.species)
      for (const name of species.otherFormes || []) {
        const form = dex.species.get(name)
        if (form.gen > 7 || !form.battleOnly || form.isMega || form.isPrimal || form.forme.includes('Totem')) continue
        if (form.id === 'greninjaash' && !set.abilities.includes('battlebond')) continue
        add(form.id, side, 'battleOnly')
      }
    }
  }
  return [...rows.values()].map(r => ({ ...r, sides: ['front', 'back'].filter(s => r.sides.includes(s)) }))
    .sort((a, b) => a.id.localeCompare(b.id))
}

export function catalogSpecies(requirements) {
  const dex = Dex.mod('gen7')
  const numbers = new Set(requirements.map(r => dex.species.get(r.id).num))
  // Incluye las familias de formas pedidas aunque no estén en el pool.
  for (const n of [646, 800]) numbers.add(n)
  return dex.species.all().filter(s => numbers.has(s.num) && s.gen <= 7 && !s.isNonstandard)
    .map(s => ({ id: s.id, name: s.name, num: s.num, forme: s.forme,
      formeOrder: dex.species.get(s.baseSpecies).formeOrder || [s.baseSpecies] }))
}

export function readPool() {
  const trainers = JSON.parse(readFileSync(fromRoot('data', 'arbol', 'trainers.json'), 'utf8')).trainers
  const sets = JSON.parse(readFileSync(fromRoot('data', 'arbol', 'player-sets.json'), 'utf8')).sets
  const requirements = poolRequirements(trainers, sets)
  return { requirements, trainers: trainers.map(t => t.id), species: catalogSpecies(requirements) }
}

if (isMain(import.meta.url)) console.log(JSON.stringify(readPool()))
