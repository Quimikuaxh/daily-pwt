import { describe, expect, it } from 'vitest'
import { importScript, readJson } from '../src/test-utils/paths'

const { buildArbolNames, generateArbolNames, gen7, missingArbolTexts, normalizeArbolIdentifiers, readArbolCsv } = await importScript('scripts/build-arbol-names.mjs')
const { buildDescriptionsEs } = await importScript('scripts/build-descriptions-es.mjs')

describe('X3: textos Gen 7 desde fuentes versionadas', () => {
  it('regenera byte a byte los textos, el dex y el manifiesto sin red ni caché', async () => {
    await expect(generateArbolNames({ check: true })).resolves.toBeDefined()
  })

  it('cubre todas las especies, formas, movimientos, habilidades, objetos y tipos de Gen 7', () => {
    const names = readJson('src', 'generated', 'arbol', 'names-es.json')
    const descriptions = readJson('src', 'generated', 'arbol', 'descriptions-es.json')
    expect(missingArbolTexts(names, descriptions)).toEqual([])
    expect(Object.keys(names.types)).toHaveLength(18)
    expect(names.species.ninetalesalola).toBe('Ninetales')
    expect(names.species.garchompmega).toBe('Garchomp')
    expect(names.moves.catastropika).toBe('Pikavoltio Letal')
    expect(names.items.pikaniumz).toBeTruthy()
    expect(descriptions.items.garchompite).toContain('Garchomp')
    expect(names.moves.hiddenpowerfire).toBe('Poder Oculto Fuego')
    expect(names.items.focussash).toBe('Banda Focus')
    expect(names.items.stick).toBe('Palo')
    expect(readJson('src', 'generated', 'names-es.json').items.stick).toBe('Puerro')
  })

  it('resuelve el movimiento Z de cada cristal exclusivo y las dos variantes de Charizard', () => {
    const names = readJson('src', 'generated', 'arbol', 'names-es.json')
    for (const item of gen7.items) {
      if (typeof item.zMove === 'string') expect(names.moves[item.zMove.toLowerCase().replace(/[^a-z0-9]/g, '')]).toBeTruthy()
      if (item.megaStone) expect(names.items[item.id]).toBeTruthy()
    }
    const dex = readJson('src', 'generated', 'arbol', 'dex-gen7.json')
    expect(dex.species.charizardmegax.baseSpecies).toBe('charizard')
    expect(dex.species.charizardmegay.baseSpecies).toBe('charizard')
    expect(dex.species.charizardmegax.spriteId).toBe('charizard-megax')
    expect(dex.moves.hiddenpowerfire.basePower).toBe(60)
  })

  it('detecta nombres y descripciones ausentes en vez de usar el inglés como sustituto', async () => {
    const files = await buildArbolNames()
    delete files['names-es.json'].moves.catastropika
    delete files['descriptions-es.json'].abilities.disguise
    expect(missingArbolTexts(files['names-es.json'], files['descriptions-es.json'])).toEqual(expect.arrayContaining([
      'nombre moves.catastropika', 'descripción abilities.disguise',
    ]))
    await expect(buildArbolNames({ csvReader: async () => [] })).rejects.toThrow('Textos Gen 7 incompletos')
  })

  it('los alias de PokeAPI mantienen el id numérico y no confunden cristales de bolsa ni Z especiales', () => {
    const rows = [{ id: '1', identifier: 'acid-downpour--physical' }, { id: '2', identifier: 'acid-downpour--special' }]
    expect(normalizeArbolIdentifiers('moves', rows)).toEqual([
      { id: '1', identifier: 'acid-downpour' }, { id: '2', identifier: 'acid-downpour--special' },
    ])
    expect(rows[0].identifier).toBe('acid-downpour--physical')
    expect(normalizeArbolIdentifiers('items', [{ id: '3', identifier: 'normalium-z--held' }, { id: '4', identifier: 'normalium-z--bag' }])).toEqual([
      { id: '3', identifier: 'normalium-z' }, { id: '4', identifier: 'normalium-z--bag' },
    ])
    expect(() => readArbolCsv('no-existe')).toThrow('CSV no incluido')
  })

  it('prefiere USUM a SM, permite SM cuando falta USUM y excluye textos posteriores', async () => {
    const csvReader = async (name: string) => {
      if (name === 'moves') return [{ id: '1', identifier: 'tackle' }, { id: '2', identifier: 'growl' }]
      if (name === 'move_flavor_text') return [
        { move_id: '1', language_id: '7', version_group_id: '17', flavor_text: 'Texto SM' },
        { move_id: '1', language_id: '7', version_group_id: '18', flavor_text: 'Texto\n USUM' },
        { move_id: '1', language_id: '7', version_group_id: '20', flavor_text: 'Texto posterior' },
        { move_id: '2', language_id: '7', version_group_id: '17', flavor_text: 'Solo SM' },
      ]
      return []
    }
    const descriptions = await buildDescriptionsEs({
      generation: { moves: [{ name: 'Tackle' }, { name: 'Growl' }], abilities: [], items: [] },
      csvReader, versionGroups: ['18', '17'], itemVersionGroups: ['18', '17'],
    })
    expect(descriptions.moves).toEqual({ growl: 'Solo SM', tackle: 'Texto USUM' })
  })
})
