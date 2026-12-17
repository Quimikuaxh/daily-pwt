import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fromRoot, importScript, readJson } from '../src/test-utils/paths'

const { ARBOL_SMOGON_TIERS, arbolPlayerSetKey, buildArbolPlayerPool, generateArbolPlayerSets, resolveArbolSmogonSet } = await importScript('scripts/build-arbol-player-sets.mjs')
const { buildPlayerPool, loadSmogonSets, compactArrays } = await importScript('scripts/build-player-sets.mjs')
const { gen7, validateArbol } = await importScript('scripts/validate-arbol.mjs')
const { NO_SYNERGY_TAG, solarBeamProblems, synergyProblems } = await importScript('scripts/lib/set-synergy.mjs')
const rules = readJson('src/core/arbol/arbol-rules.json')
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'
const raw = (change = {}) => ({ item: 'Garchompite', ability: 'Rough Skin', moves: ['Earthquake', 'Outrage', 'Stone Edge', 'Swords Dance'], nature: 'Jolly', evs: { atk: 252, def: 4, spe: 252 }, ...change })
const treeSet = (change = {}) => ({ id: 'cintia-garchomp-1', ...resolveArbolSmogonSet('Garchomp', 'físico', raw()), source: 'tree', sourceUrl: 'https://example.org/tree', ...change })
const build = (change = {}) => buildArbolPlayerPool({ trainersFile: { trainers: [] }, smogonByTier: {}, genericSets: [], rules, ...change })

describe('X2: pool del jugador del Árbol', () => {
  it('reutiliza la primera opción Smogon sin producto cartesiano y evita movimientos repetidos', () => {
    const resolved = resolveArbolSmogonSet('Garchomp', 'opciones', raw({
      item: ['Garchompite', 'Life Orb'], ability: ['Rough Skin', 'Sand Veil'], nature: ['Jolly', 'Adamant'],
      evs: [{ atk: 252, def: 4, spe: 252 }, { hp: 252, atk: 252, def: 4 }],
      moves: [['Earthquake', 'Dig'], ['Earthquake', 'Outrage'], 'Stone Edge', 'Swords Dance'],
    }))
    expect(resolved).toMatchObject({ item: 'garchompite', abilities: ['roughskin'], nature: 'jolly', evs: { atk: 252, def: 4, spe: 252, hp: 0 }, moves: ['earthquake', 'outrage', 'stoneedge', 'swordsdance'] })
    expect(resolveArbolSmogonSet('Garchomp', 'sin alternativa', raw({ moves: ['Earthquake', ['Earthquake']] })).problem).toMatch(/sin alternativa/)
    expect(resolveArbolSmogonSet('Garchomp', 'sin EV', raw({ evs: undefined })).problem).toMatch(/sin naturaleza o EV/)
    const hiddenPower = resolveArbolSmogonSet('Magnezone', 'Poder Oculto', raw({ moves: ['Thunderbolt', 'Hidden Power Fire', 'Flash Cannon', 'Volt Switch'] }))
    expect(hiddenPower.moves).toContain('hiddenpowerfire')
    expect(ARBOL_SMOGON_TIERS).toEqual(['ubers', 'ou', 'uu', 'ru', 'nu', 'pu', 'zu'])
  })

  it('excluye LC aunque el lector lo proporcione y conserva solo un set por entrada Smogon', async () => {
    const { playerSetsFile } = await build({ smogonByTier: {
      ou: { url: 'https://example.org/ou.json', sets: { Garchomp: { opciones: raw({ item: ['Garchompite', 'Life Orb'] }) } } },
      lc: { url: 'https://example.org/lc.json', sets: { Garchomp: { otro: raw({ item: 'Life Orb' }) } } },
    } })
    expect(playerSetsFile.sets).toHaveLength(1)
    expect(playerSetsFile.sets[0]).toMatchObject({ source: 'smogon', sourceUrl: 'https://example.org/ou.json', tags: ['source:smogon-ou'] })
  })

  it('filtra preevoluciones, prohibidas y sus formas, megas, completion y sets ilegales', async () => {
    const invalid = [
      treeSet({ species: 'pikachu', abilities: ['static'] }),
      treeSet({ species: 'mew', abilities: ['synchronize'] }),
      treeSet({ species: 'deoxysattack', abilities: ['pressure'] }),
      treeSet({ species: 'garchompmega', abilities: ['sandforce'] }),
      treeSet({ source: 'completion' }), treeSet({ moves: ['spore', 'outrage', 'stoneedge', 'swordsdance'] }),
      treeSet({ moves: ['scaleshot', 'outrage', 'stoneedge', 'swordsdance'] }),
      treeSet({ evs: { hp: 252, atk: 252, def: 4, spa: 0, spd: 0, spe: 252 } }),
      treeSet({ item: 'charizarditex' }), treeSet({ nature: 'brava' }), treeSet({ abilities: ['levitate'] }),
    ]
    const { playerSetsFile, report } = await build({ trainersFile: { trainers: [{ id: 'cintia', pool: [...invalid, treeSet()] }] } })
    expect(playerSetsFile.sets).toHaveLength(1)
    expect(report.discarded).toHaveLength(invalid.length)
    expect(report.discarded.every((entry: any) => entry.reason)).toBe(true)
  })

  it('deduplica sin orden de habilidades y movimientos, pero distingue naturaleza y EV; acumula orígenes', async () => {
    const original = treeSet()
    const { playerSetsFile, report } = await build({ genericSets: [original, { ...original, moves: [...original.moves].reverse() }, treeSet({ nature: 'adamant' }), treeSet({ evs: { ...original.evs, def: 0 } })],
      trainersFile: { trainers: [{ id: 'cintia', pool: [original] }] } })
    expect(playerSetsFile.sets).toHaveLength(3)
    expect(playerSetsFile.sets[0].tags).toEqual(['source:tree-generic', 'source:tree-cintia'])
    expect(report.duplicates).toHaveLength(2)
    expect(report.underFullEv).toEqual([]) // 504 no está por debajo del tope.
    expect(arbolPlayerSetKey(treeSet({ abilities: ['roughskin', 'sandveil'] }))).toBe(arbolPlayerSetKey(treeSet({ abilities: ['sandveil', 'roughskin'] })))
  })

  it('anota las habilidades normales supuestas sin oculta y conserva los EV inferiores a 504', async () => {
    const original = treeSet({ abilities: undefined, evs: { hp: 0, atk: 252, def: 0, spa: 0, spd: 0, spe: 248 } })
    const { playerSetsFile, report } = await build({ genericSets: [original] })
    expect(playerSetsFile.sets[0].abilities).toEqual(['sandveil'])
    expect(report.abilityFallbacks[0]).toMatchObject({ id: playerSetsFile.sets[0].id, abilities: ['sandveil'] })
    expect(report.evTotals).toEqual([{ id: playerSetsFile.sets[0].id, total: 500 }])
    expect(report.underFullEv).toEqual(report.evTotals)
  })

  it('genera ids deterministas y únicos frente a los rivales y conserva ids al filtrar una fila anterior', async () => {
    const input = { trainersFile: { trainers: [{ id: 'cintia', pool: [treeSet()] }] }, genericSets: [treeSet({ nature: 'brava' }), treeSet()] }
    const a = await build(input)
    const b = await build(input)
    expect(a).toEqual(b)
    const ids = a.playerSetsFile.sets.map((set: any) => set.id)
    expect(ids).toEqual(['tree-generic-garchomp-2'])
    expect(new Set([...ids, 'cintia-garchomp-1']).size).toBe(ids.length + 1)
  })

  it('no incorpora sets ni etiquetas de los nuevos rivales al pool histórico del jugador', async () => {
    const { playerSetsFile } = await build({ trainersFile: { trainers: [{ id: 'magno', pool: [treeSet()] }] } })
    expect(playerSetsFile.sets).toEqual([])
  })

  it('regenera pool e informe byte a byte desde fuentes versionadas, con --check sin escrituras', async () => {
    const result = await generateArbolPlayerSets({ check: true })
    expect(json(result.playerSetsFile)).toBe(readFileSync(fromRoot('data/arbol/player-sets.json'), 'utf8'))
    expect(json(result.report)).toBe(readFileSync(fromRoot('data/arbol/raw/player-sets-report.json'), 'utf8'))
    expect(await generateArbolPlayerSets({ check: true })).toEqual(result)
  }, 30000)

  it('el pool completo es legal, tiene ids únicos y etiquetas de sinergia evaluadas en Gen 7', async () => {
    const playerSetsFile = readJson('data/arbol/player-sets.json')
    const trainersFile = readJson('data/arbol/trainers.json')
    const names = readJson('src/generated/arbol/names-es.json')
    expect((await validateArbol({ trainersFile, playerSetsFile, names, rules })).problems).toEqual([])
    for (const set of playerSetsFile.sets) {
      const problems = set.tags.some((tag: string) => tag.startsWith('source:smogon-')) ? solarBeamProblems(set, gen7) : synergyProblems(set, gen7)
      expect(set.tags.includes(NO_SYNERGY_TAG), set.id).toBe(problems.length > 0)
    }
    const report = readJson('data/arbol/raw/player-sets-report.json')
    expect(report.evTotals).toHaveLength(playerSetsFile.sets.length)
    expect(report.underFullEv).toEqual(report.evTotals.filter((entry: any) => entry.total < 504))
  }, 30000)

  it('regenera el pool y el informe de sinergia del PWT sin cambiar un byte de las salidas anteriores a X2', () => {
    const { sets, noSynergy } = buildPlayerPool(readJson('data/trainers.json').trainers, loadSmogonSets())
    for (const [path, value, hash] of [
      ['data/player-sets.json', sets, '65a24e2bc86e857b3bed52dc9e65c2d053a4f669d35ce8bbc378cbae96457d9d'],
      ['data/player-sets-no-synergy.json', noSynergy, '81a048e0cdf2499df3b7dd8b16b3963050b0b3114cece5318523849a9df908fd'],
    ] as const) {
      const content = compactArrays(JSON.stringify(value, null, 2)) + '\n'
      expect(content).toBe(readFileSync(fromRoot(path), 'utf8'))
      expect(createHash('sha256').update(content).digest('hex')).toBe(hash)
    }
  }, 30000)
})
