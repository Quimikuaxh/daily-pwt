import { describe, it, expect } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { importScript, readJson } from '../src/test-utils/paths'

const { arbolMusicProblems, arbolSetProblems, arbolTrainerProblems, arbolScheduleProblems, validateArbol, arbolAssetProblems, arbolAssetFileProblems } = await importScript('scripts/validate-arbol.mjs')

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

  it('exige trazabilidad de las propuestas y las reserva al rival', async () => {
    const proposal = legalSet({ source: 'propuesta', verified: false, origin: 'Jose, 02/12/2026, Showdown Gen 7' })
    expect(await arbolSetProblems(proposal, 'x', { rules })).toEqual([])
    for (const change of [{ verified: true }, { origin: '' }]) expect((await arbolSetProblems({ ...proposal, ...change }, 'x', { rules })).join()).toContain('propuesta requiere')
    expect((await arbolSetProblems(proposal, 'x', { rules, player: true })).join()).toContain('solo en rivales')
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
    ['rival fuera de la bolsa', { id: 'hau' }, /no es uno de los rivales/],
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

  it('el calendario empieza con los 14 originales y pasa a la bolsa ampliada, sin Sina, en el día 14 (DEC-131, DEC-135)', () => {
    const schedule = readJson('data', 'arbol', 'trainers.json').rosterSchedule
    const original = { fromDayIndex: 0, trainerIds: rules.legacyTrainerIds }
    const expanded = rules.trainerIds.filter((id: string) => id !== 'sina')
    expect(schedule).toEqual([original, { fromDayIndex: 14, trainerIds: expanded }])
    expect(arbolScheduleProblems(schedule, rules)).toEqual([])
    expect(arbolScheduleProblems([{ fromDayIndex: 0, trainerIds: rules.trainerIds }], rules).join()).toMatch(/rosterExpansionDay/)
    expect(arbolScheduleProblems([original, { fromDayIndex: 14, trainerIds: expanded.slice(0, -1) }], rules)).not.toEqual([])
    expect(arbolScheduleProblems([original, { fromDayIndex: 14, trainerIds: rules.trainerIds }], rules)).not.toEqual([])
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


describe('validate-arbol: cobertura de recursos X4', () => {
  const input = {
    trainersFile: { trainers: [{ id: 'cintia', sprite: 'cintia', pool: [{ species: 'garchomp', item: 'garchompite' }] }] },
    playerSetsFile: { sets: [{ species: 'mukalola', item: 'assaultvest' }] },
  }
  const ids = ['garchomp', 'garchomp-mega', 'muk-alola']
  const boxes = Object.fromEntries(['front', 'back'].map((side) => [side, Object.fromEntries(ids.map((id) => [id, [0, 0, 1, 1, 1, 1]]))]))
  const icons = Object.fromEntries(ids.map((id) => [id, 1]))

  it('omite recursos aún no descargados y detecta una entrega parcial', () => {
    const root = mkdtempSync(resolve(tmpdir(), 'arbol-validation-'))
    try {
      const options = { ...input, generatedDirectory: root, publicDirectory: root }
      expect(arbolAssetFileProblems(options)).toEqual([])
      writeFileSync(resolve(root, 'sprites-manifest.json'), '{}\n')
      expect(arbolAssetFileProblems(options).join('\n')).toMatch(/falta sprites\/gen7\/front\/garchomp-mega.gif/)
    } finally { rmSync(root, { recursive: true, force: true }) }
  })

  it('acepta cobertura completa incluyendo mega y Alola', () => {
    expect(arbolAssetProblems({ ...input, boxes, icons, hasFile: () => true })).toEqual([])
  })

  it('detecta espalda, caja e icono de mega y retrato del rival ausentes', () => {
    const partialBoxes = structuredClone(boxes)
    delete partialBoxes.back!['garchomp-mega']
    const partialIcons = { ...icons }; delete partialIcons['garchomp-mega']
    const problems = arbolAssetProblems({ ...input, boxes: partialBoxes, icons: partialIcons,
      hasFile: (path: string) => !path.endsWith('/back/garchomp-mega.gif') && !path.endsWith('/cintia.png'),
    })
    expect(problems).toHaveLength(4)
    expect(problems.join('\n')).toMatch(/falta caja válida back\/garchomp-mega/)
    expect(problems.join('\n')).toMatch(/falta icono garchomp-mega/)
    expect(problems.join('\n')).toMatch(/sprite del rival cintia/)
  })

  it('no acepta cajas vacías ni iconos de relleno', () => {
    expect(arbolAssetProblems({ ...input, boxes: null, icons: { garchomp: -1 }, hasFile: () => false }).join('\n')).toMatch(/falta caja válida/)
  })
})

describe('validate-arbol: música', () => {
  const index = { music: { 'arbol-x': { path: 'audio/music/arbol-x.m4a' } }, trainers: { rojo: 'arbol-x' } }
  const file = (music: string | null) => ({ trainers: [{ id: 'rojo', music }] })
  it('acepta un tema del índice con su fichero', () => {
    expect(arbolMusicProblems(file('arbol-x'), index, () => true)).toEqual([])
  })
  it.each([
    ['rival sin tema', file(null), () => true, /sin tema/],
    ['tema fuera del índice', file('arbol-y'), () => true, /no está en el índice/],
    ['fichero ausente', file('arbol-x'), () => false, /falta audio\/music\/arbol-x.m4a/],
  ])('rechaza: %s', (_label, trainers, hasFile, expected) => {
    expect(arbolMusicProblems(trainers, index, hasFile).join('\n')).toMatch(expected)
  })
  it('sin índice de audio aún no exige nada', () => {
    expect(arbolMusicProblems(file(null), null, () => false)).toEqual([])
  })
})
