import { describe, expect, it } from 'vitest'
import { importScript, readJson } from '../src/test-utils/paths'
import { arbolChallengeFor, getArbolChallenge, pickRivalSets, arbolItemKind, isForbiddenInArbol } from '../src/core/arbol/challenge'
import { loadArbolData } from '../src/data/arbolData'
import { addDays, range } from '../src/test-utils/dates'
import { dailyModeFor } from '../src/core/dailyMode'

const { treeEvs } = await importScript('scripts/lib/arbol-specials.mjs')
const { arbolSetProblems, validateArbol } = await importScript('scripts/validate-arbol.mjs')
const rules = readJson('src', 'core', 'arbol', 'arbol-rules.json')
const file = readJson('data', 'arbol', 'trainers.json')
const data = loadArbolData()

describe('especiales aprobados el 02/12/2026', () => {
  it('interpreta los bits EV en orden ROM y conserva 252×2 / 170×3', () => {
    expect(treeEvs(10)).toEqual({ hp: 0, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 })
    expect(treeEvs(17)).toEqual({ hp: 252, atk: 0, def: 0, spa: 252, spd: 0, spe: 0 })
    expect(treeEvs(56)).toEqual({ hp: 0, atk: 0, def: 0, spa: 170, spd: 170, spe: 170 })
    expect(() => treeEvs(1)).toThrow('Banderas EV')
  })

  it('importa 11/10/2 sets oficiales y separa los propios con IV 25', async () => {
    for (const [id, count] of [['giovanni', 11], ['chris', 10], ['lylia', 2]] as const) {
      const trainer = data.trainers.find(t => t.id === id)!
      expect(trainer).toMatchObject({ category: 'special', ivs: 25 })
      expect(trainer.pool.filter(s => s.source === 'tree')).toHaveLength(count)
    }
    expect(data.trainers.find(t => t.id === 'chris')!.pool).toHaveLength(12)
    expect(data.trainers.find(t => t.id === 'lylia')!.pool).toHaveLength(14)
    for (const set of data.trainers.flatMap(t => t.pool).filter(s => s.source === 'propuesta')) {
      expect(set.verified).toBe(false)
      expect(set.origin).toMatch(set.id.startsWith('maximo-') ? /22\/12\/2026/ : ['mewtwo', 'kyuremwhite'].includes(set.species) ? /15\/12\/2026/ : /02\/12\/2026/)
    }
    expect((await validateArbol({ trainersFile: file, playerSetsFile: null, names: data.names, rules })).problems).toEqual([])
  })

  it('acepta cada legendario únicamente para su jefe y siempre lo prohíbe al jugador', async () => {
    for (const [id, species] of Object.entries(rules.allowedForbidden) as [string, string[]][]) {
      for (const speciesId of species) {
        const set = data.trainers.find(t => t.id === id)!.pool.find(s => s.species === speciesId)!
        expect(await arbolSetProblems(set, 'x', { rules, trainerId: id })).toEqual([])
        expect((await arbolSetProblems(set, 'x', { rules, trainerId: 'chris' })).join()).toContain('prohibida')
        expect((await arbolSetProblems(set, 'x', { rules, trainerId: id, player: true })).join()).toContain('prohibida')
        expect(isForbiddenInArbol(data.dex)(speciesId)).toBe(true)
        expect(data.playerSets.some(s => s.species === speciesId)).toBe(false)
      }
    }
  })

  it('lleva siempre el legendario insignia y limita a una megapiedra y un cristal Z', () => {
    for (const trainer of data.trainers.filter(t => !rules.legacyTrainerIds.includes(t.id))) {
      for (const i of range(100)) {
        const sets = pickRivalSets(trainer, data.dex, `especial:${i}`)
        expect(sets).toHaveLength(6)
        // El legendario insignia va siempre, y si el jefe tiene dos, solo uno.
        const signature: string[] = rules.allowedForbidden[trainer.id] ?? []
        expect(sets.filter(s => signature.includes(s.species))).toHaveLength(signature.length > 0 ? 1 : 0)
        expect(sets.filter(s => arbolItemKind(s.item) === 'megaStone').length).toBeLessThanOrEqual(1)
        expect(sets.filter(s => arbolItemKind(s.item) === 'zCrystal').length).toBeLessThanOrEqual(1)
      }
    }
  })

  it('copia los sets compartidos completos con ids propios por jefe', () => {
    for (const [a, b, species] of [['magno', 'aquiles', 'mightyena'], ['magno', 'aquiles', 'crobat'], ['magno', 'helio', 'crobat'], ['helio', 'lysson', 'gyarados'], ['helio', 'lysson', 'honchkrow'], ['helio', 'lysson', 'houndoom']]) {
      const pools = [a, b].map(id => data.trainers.find(t => t.id === id)!.pool.filter(s => s.species === species))
      expect(pools[0].length).toBeGreaterThan(0)
      expect(pools[0].map(({ id: _id, ...s }) => s)).toEqual(pools[1].map(({ id: _id, ...s }) => s))
      pools[1].forEach(s => expect(s.id).toMatch(new RegExp(`^${b}-`)))
    }
  })

  it('Lylia entra con seis especies y permite Altarianita y Fitostal Z sin superar los límites', () => {
    const trainer = data.trainers.find(t => t.id === 'lylia')!
    expect(new Set(trainer.pool.map(s => s.species))).toEqual(new Set(['ribombee', 'comfey', 'clefable', 'ninetalesalola', 'lilligant', 'altaria']))
    expect(data.rosterSchedule.at(-1)!.trainerIds).toContain('lylia')
    expect(arbolChallengeFor('2026-12-02', 'lylia', data).rivalTeam).toHaveLength(6)
    let sawMegaAndZ = false
    for (const i of range(100)) {
      const sets = pickRivalSets(trainer, data.dex, `lylia:${i}`)
      expect(new Set(sets.map(s => s.species)).size).toBe(6)
      expect(sets.filter(s => arbolItemKind(s.item) === 'megaStone').length).toBeLessThanOrEqual(1)
      expect(sets.filter(s => arbolItemKind(s.item) === 'zCrystal').length).toBeLessThanOrEqual(1)
      sawMegaAndZ ||= sets.some(s => s.species === 'altaria' && s.item === 'altarianite') && sets.some(s => s.species === 'comfey' && s.item === 'grassiumz')
    }
    expect(sawMegaAndZ).toBe(true)
  })

  it('Chris entra con Raichu de Alola sin Z y todo sorteo respeta un único cristal', () => {
    const trainer = data.trainers.find(t => t.id === 'chris')!
    expect(new Set(trainer.pool.map(s => s.species)).size).toBe(6)
    expect(trainer.pool.filter(s => s.species === 'raichualola').map(s => s.item)).toEqual(['lifeorb', 'focussash'])
    expect(data.rosterSchedule.at(-1)!.trainerIds).toContain('chris')
    for (const i of range(100)) {
      const sets = pickRivalSets(trainer, data.dex, `chris:${i}`)
      expect(new Set(sets.map(s => s.species)).size).toBe(6)
      expect(sets.filter(s => arbolItemKind(s.item) === 'zCrystal')).toHaveLength(1)
      expect(sets.find(s => s.species === 'vikavolt')!.item).toMatch(/z$/)
      expect(sets.find(s => s.species === 'togedemaru')!.item).toBe('redcard')
    }
    // El pool oficial incluye también Togedemaru con Z; el sorteo debe descartarlo,
    // porque Vikavolt tiene un cristal en ambos sets y no se cambian objetos oficiales.
    expect(trainer.pool.some(s => s.species === 'togedemaru' && arbolItemKind(s.item) === 'zCrystal')).toBe(true)
  })

  it('Máximo lleva sus seis Pokémon del PWT, con Metagrossita (insignia, el último) y Litostal Z en Archeops (DEC-137)', () => {
    const trainer = data.trainers.find(t => t.id === 'maximo')!
    const pwt = readJson('data', 'trainers.json').trainers.find((t: { id: string }) => t.id === 'maximo').variants.find((v: { id: string }) => v.id === 'maximo-champions').team
    const items: Record<string, string> = { metagross: 'metagrossite', archeops: 'rockiumz' }
    expect(trainer.pool.map(({ species, item, moves, abilities }) => ({ species, item, moves, abilities })))
      .toEqual(pwt.map((s: { species: string, item: string, moves: string[], abilities: string[] }) => ({ species: s.species, item: items[s.species] ?? s.item, moves: s.moves, abilities: s.abilities })))
    const { rivalTeam } = arbolChallengeFor('2027-01-20', 'maximo', data)
    expect(rivalTeam.at(-1)!.species).toBe('metagross')
    expect(new Set(rivalTeam.map(s => s.species)).size).toBe(6)
  })

  it('la bolsa ampliada entra en una frontera de ciclo y no cambia los 14 primeros retos', () => {
    expect(data.rosterSchedule).toEqual([{ fromDayIndex: 0, trainerIds: rules.legacyTrainerIds }, { fromDayIndex: 14, trainerIds: rules.trainerIds.filter((id: string) => id !== 'sina') }])
    const before = { ...data, rosterSchedule: [{ fromDayIndex: 0, trainerIds: rules.legacyTrainerIds }] }
    const dates = range(60).map(i => addDays('2026-12-16', i)).filter(date => dailyModeFor(date) === 'arbol').slice(0, 14)
    for (const date of dates) expect(getArbolChallenge(date, data)).toEqual(getArbolChallenge(date, before))
  })

  it('Sina conserva el fallback 2D y no vuelve a publicarse bajo la identidad rechazada', () => {
    expect(readJson('src', 'generated', 'arbol', 'sprites3d.json')).not.toHaveProperty('sina-front')
    const manifest = readJson('public', 'sprites', 'arbol3d', 'manifest.json')
    expect(manifest.sprites.some((sprite: { name: string }) => sprite.name === 'sina-front')).toBe(false)
    expect(manifest.fallback.find((sprite: { id: string }) => sprite.id === 'sina').reason).toContain('Identidad rechazada')
  })
})
