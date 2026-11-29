import { describe, it, expect } from 'vitest'
import { importScript, readJson } from '../src/test-utils/paths'

const { arbolSetProblems, arbolTrainerProblems, arbolScheduleProblems, validateArbol } = await importScript('scripts/validate-arbol.mjs')

// docs/ARBOL-BATALLA.md §3.3: el validador del Árbol acepta un set legal de Gen 7 y rechaza cada clase de dato roto.
const rules = readJson('src', 'core', 'arbol', 'arbol-rules.json')
const evs = (change: Record<string, number> = {}) => ({ hp: 0, atk: 252, def: 0, spa: 0, spd: 4, spe: 252, ...change })
const legalSet = (change: Record<string, unknown> = {}) => ({
  id: 'cintia-garchomp-1', species: 'garchomp', level: 50, item: 'garchompite', abilities: ['roughskin'],
  moves: ['earthquake', 'outrage', 'stoneedge', 'swordsdance'], nature: 'jolly', evs: evs(), verified: true,
  source: 'tree', sourceUrl: 'https://bulbapedia.bulbagarden.net/wiki/List_of_Battle_Tree_Trainers', ...change,
})

describe('validate-arbol: sets', () => {
  it('acepta un set legal de Gen 7 con megapiedra', async () => {
    expect(await arbolSetProblems(legalSet(), 'x', { rules })).toEqual([])
  })

  it('acepta un movimiento de Gen 7 y un cristal Z genérico', async () => {
    const set = legalSet({ id: 'kiawe-turtonator-1', species: 'turtonator', item: 'firiumz', abilities: ['shellarmor'], moves: ['shellsmash', 'flamethrower', 'dragonpulse', 'flashcannon'], nature: 'modest', source: 'completion', origin: 'pool de Dexio' })
    expect(await arbolSetProblems(set, 'x', { rules })).toEqual([])
  })

  it.each([
    ['especie especial prohibida', { species: 'necrozma', abilities: ['prismarmor'], item: 'leftovers', moves: ['photongeyser', 'earthquake', 'stealthrock', 'calmmind'] }, /prohibida en el Árbol/],
    ['forma de una especie prohibida', { species: 'deoxysattack', abilities: ['pressure'], item: 'lifeorb', moves: ['psychoboost', 'superpower', 'shadowball', 'icebeam'] }, /prohibida en el Árbol/],
    ['megaevolución como especie', { species: 'garchompmega', abilities: ['sandforce'] }, /megaevolución/],
    ['megapiedra de otra especie', { item: 'charizarditex' }, /no es de Garchomp/],
    ['cristal Z exclusivo de otra especie', { item: 'pikaniumz' }, /no es de Garchomp/],
    ['objeto inexistente', { item: 'notanitem' }, /objeto inexistente/],
    ['movimiento que no aprende', { moves: ['spore', 'outrage', 'stoneedge', 'swordsdance'] }, /no aprende/],
    ['movimiento de Gen 8', { moves: ['scaleshot', 'outrage', 'stoneedge', 'swordsdance'] }, /inexistente en Gen 7/],
    ['naturaleza no válida', { nature: 'brava' }, /naturaleza no válida/],
    ['EV por encima de 252', { evs: evs({ atk: 255 }) }, /EV fuera de rango/],
    ['más de 510 EV', { evs: evs({ hp: 252 }) }, /más de 510 EV/],
    ['nivel 100', { level: 100 }, /nivel 100/],
    ['id no válido', { id: 'Cintia Garchomp' }, /id de set no válido/],
    ['añadido sin origin', { source: 'completion' }, /sin origin/],
    ['source desconocido', { source: 'wiki' }, /source no válido/],
  ])('rechaza: %s', async (_label, change, expected) => {
    expect((await arbolSetProblems(legalSet(change), 'x', { rules })).join('\n')).toMatch(expected)
  })

  it('acepta Poder Oculto con tipo (Gen 7 le da el id común «hiddenpower»)', async () => {
    const set = legalSet({ id: 'cintia-roserade-1', species: 'roserade', item: 'lifeorb', abilities: ['naturalcure'], moves: ['gigadrain', 'sludgebomb', 'hiddenpowerfire', 'shadowball'], nature: 'timid', evs: evs({ atk: 0, spa: 252 }) })
    expect(await arbolSetProblems(set, 'x', { rules })).toEqual([])
  })

  it('rechaza en el pool del jugador una forma sin evolucionar, que en los rivales vale (Pikachu de Rojo)', async () => {
    const pikachu = legalSet({ id: 'rojo-pikachu-1', species: 'pikachu', item: 'lightball', abilities: ['static'], moves: ['volttackle', 'irontail', 'quickattack', 'thunderbolt'], nature: 'hasty', source: 'completion', origin: 'Smogon Gen 7' })
    expect(await arbolSetProblems(pikachu, 'x', { rules })).toEqual([])
    expect((await arbolSetProblems(pikachu, 'x', { rules, player: true })).join('\n')).toMatch(/no está totalmente evolucionado/)
  })

  it('con los nombres en español, exige el del movimiento Z del cristal', async () => {
    const set = legalSet({ id: 'rojo-pikachu-1', species: 'pikachu', item: 'pikaniumz', abilities: ['static'], moves: ['volttackle', 'irontail', 'quickattack', 'thunderbolt'] })
    const names = { species: { pikachu: 'Pikachu' }, items: { pikaniumz: 'Pikastal Z' }, abilities: { static: 'Elec. Estática' }, moves: { volttackle: 'Placaje Eléc.', irontail: 'Cola Férrea', quickattack: 'Ataque Rápido', thunderbolt: 'Rayo' } }
    expect((await arbolSetProblems(set, 'x', { rules, names })).join('\n')).toMatch(/movimiento Z «catastropika»/)
  })
})

const trainer = (change: Record<string, unknown> = {}) => ({
  id: 'aza', nameEs: 'Aza', nameEn: 'Grimsley', gender: 'M', category: 'special', classEs: 'Entrenador Pokémon', ivs: 25, sprite: 'aza', music: null,
  pool: ['absol', 'bisharp', 'drapion', 'honchkrow', 'houndoom', 'liepard'].map((species, index) => ({ id: `aza-${species}-1`, species, source: 'tree', index })),
  ...change,
})

describe('validate-arbol: rivales y calendario', () => {
  it('acepta un especial con seis especies', () => {
    expect(arbolTrainerProblems(trainer(), rules)).toEqual([])
  })

  it.each([
    ['rival fuera de los 14', { id: 'hau' }, /no es uno de los 14/],
    ['IV de una Leyenda en un especial', { ivs: 30 }, /ivs 30/],
    ['menos de seis especies', { pool: trainer().pool.slice(0, 5) }, /5 especies/],
    ['especie añadida no aprobada', { pool: [...trainer().pool, { id: 'aza-zoroark-1', species: 'zoroark', source: 'completion' }] }, /especies añadidas/],
    ['poolTier en un especial', { pool: trainer().pool.map((set, i) => (i === 0 ? { ...set, poolTier: 'super' } : set)) }, /poolTier solo vale/],
    ['id de set de otro rival', { pool: trainer().pool.map((set, i) => (i === 0 ? { ...set, id: 'guzman-absol-1' } : set)) }, /debe empezar por «aza-»/],
  ])('rechaza: %s', (_label, change, expected) => {
    expect(arbolTrainerProblems(trainer(change), rules).join('\n')).toMatch(expected)
  })

  it('las formas de una especie cuentan como una sola (Muk y Muk de Alola)', () => {
    const pool = ['absol', 'bisharp', 'drapion', 'honchkrow', 'muk', 'mukalola'].map((species) => ({ id: `aza-${species}-1`, species, source: 'tree' }))
    expect(arbolTrainerProblems(trainer({ pool }), rules).join('\n')).toMatch(/5 especies/)
  })

  it('exige las especies añadidas de §3.2 (Blasco: Roserade y Azumarill)', () => {
    const blasco = trainer({ id: 'blasco', nameEs: 'Blasco', nameEn: 'Wally', sprite: 'blasco', pool: ['altaria', 'gallade', 'magnezone', 'garchomp', 'roserade'].map((species) => ({ id: `blasco-${species}-1`, species, source: species === 'roserade' ? 'completion' : 'tree' })) })
    expect(arbolTrainerProblems(blasco, rules).join('\n')).toMatch(/se esperan \["azumarill","roserade"\]/)
  })

  it('el calendario es una sola entrada con los 14', () => {
    expect(arbolScheduleProblems([{ fromDayIndex: 0, trainerIds: rules.trainerIds }], rules)).toEqual([])
    expect(arbolScheduleProblems([{ fromDayIndex: 0, trainerIds: rules.trainerIds.slice(1) }], rules).join('\n')).toMatch(/exactamente los 14/)
  })
})

describe('validate-arbol: ficheros', () => {
  it('rechaza el pool del jugador vacío cuando existe el fichero', async () => {
    for (const sets of [[], undefined]) {
      const { problems } = await validateArbol({ trainersFile: null, playerSetsFile: { dataVersion: 'arbol-1', sets }, rules })
      expect(problems).toContain('player-sets.json: pool del jugador vacío')
    }
  })

  it('sin ficheros no hay problemas', async () => {
    expect((await validateArbol({ trainersFile: null, playerSetsFile: null, rules })).problems).toEqual([])
  })

  it('detecta ids repetidos y la fuente «completion» en el pool del jugador', async () => {
    const set = legalSet({ id: 'smogon-garchomp-1', source: 'completion', origin: 'x' })
    const { problems } = await validateArbol({ trainersFile: null, playerSetsFile: { dataVersion: 'v', sets: [set, set] }, rules })
    expect(problems.join('\n')).toMatch(/id de set duplicado/)
    expect(problems.join('\n')).toMatch(/solo vale en los pools rivales/)
  })
})
