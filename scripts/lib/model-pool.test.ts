import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { importScript } from '../../src/test-utils/paths'

const fixture = () => ({ trainers: [{ id: 'rojo', pool: [
  { species: 'charizard', item: 'charizarditex', abilities: ['blaze'] },
  { species: 'wishiwashi', item: 'sitrusberry', abilities: ['schooling'] },
] }], sets: [{ species: 'charizard', item: 'charizarditey', abilities: ['blaze'] }] })

describe('Catálogo y manifiesto de modelos USUM sin ROM', () => {
  it('une lados y añade megas y formas de combate según los sets', async () => {
    const { poolRequirements } = await importScript('scripts/lib/model-pool.mjs')
    const { trainers, sets } = fixture()
    const rows = poolRequirements(trainers, sets)
    expect(rows.find((r: { id: string }) => r.id === 'charizard').sides).toEqual(['front', 'back'])
    expect(rows.find((r: { id: string }) => r.id === 'charizardmegax').sides).toEqual(['front'])
    expect(rows.find((r: { id: string }) => r.id === 'charizardmegay').sides).toEqual(['back'])
    expect(rows.find((r: { id: string }) => r.id === 'wishiwashischool').sides).toEqual(['front'])
    expect(() => poolRequirements([], [{ species: 'corviknight', item: '', abilities: [] }])).toThrow('USUM')
  })

  it('el catálogo versionado cubre el pool real y distingue los sexos y Alola', async () => {
    const { readPool } = await importScript('scripts/lib/model-pool.mjs')
    const pool = readPool()
    const catalog = JSON.parse(readFileSync(new URL('../../data/arbol/model-catalog.json', import.meta.url), 'utf8'))
    const rows = new Map(catalog.pokemon.map((r: { id: string }) => [r.id, r]))
    for (const row of pool.requirements) expect(rows.has(row.id), row.id).toBe(true)
    expect(pool.trainers).toHaveLength(14)
    expect(rows.get('raichualola')).toMatchObject({ variant: 2, entry: 433 })
    expect(rows.get('meowsticf')).toMatchObject({ variant: 1, entry: 8794 })
  })

  it('el renderer usa kind y lados explícitos y filtra fallos y dudosos', async () => {
    const { manifestJobs } = await importScript('scripts/lib/model-render.mjs')
    const models = [
      { id: 'rotomwash', kind: 'pokemon', sides: ['back'], file: 'rotomwash.gltf', status: 'ok' },
      { id: 'rojo', kind: 'trainer', sides: ['front'], file: 'rojo.gltf', status: 'dudoso' },
      { id: 'unknown', kind: 'pokemon', sides: ['front'], file: null, status: 'fallo' },
    ]
    expect(manifestJobs({ version: 1, models })).toEqual([{ id: 'rotomwash', trainer: false, sides: ['back'] }])
    expect(manifestJobs({ version: 1, models }, { includeDoubtful: true })).toHaveLength(2)
    expect(manifestJobs({ version: 1, models: [{ ...models[0], file: null, status: 'dudoso', pending: true }] },
      { includeDoubtful: true })).toEqual([])
    expect(() => manifestJobs({ version: 2, models })).toThrow()
    for (const patch of [{ id: '../escape' }, { file: '../other.gltf' }, { sides: ['left'] }, { kind: 'other' }]) {
      expect(() => manifestJobs({ version: 1, models: [{ ...models[0], ...patch }] })).toThrow()
    }
    expect(() => manifestJobs({ version: 1, models: [models[0], models[0]] })).toThrow()
  })
})
