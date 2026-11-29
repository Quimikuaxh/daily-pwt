import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { importScript, fromRoot, readJson } from '../src/test-utils/paths'

const { parseArbolBulbapedia, parseArbolWikidex, generateArbol, readArbolSource } = await importScript('scripts/import-arbol.mjs')
const fixture = (name: string) => readFileSync(fromRoot('scripts', 'fixtures', 'arbol', name), 'utf8')

describe('X1: parser de capturas reales del Árbol', () => {
  it('selecciona USUM, conserva filas comunes y lee naturaleza y las seis estadísticas', () => {
    const tables = parseArbolBulbapedia(fixture('bulbapedia.html'))
    const colress = tables.find((t: any) => t.section === 'Colress')
    expect(colress.sets).toHaveLength(2)
    expect(colress.excluded).toHaveLength(2)
    expect(colress.sets[0]).toEqual({ species: 'magnezone', item: 'brightpowder',
      moves: ['thunder', 'flashcannon', 'magnetrise', 'thunderwave'], nature: 'timid',
      evs: { hp: 0, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 } })
    expect(colress.sets[1].evs).toEqual({ hp: 252, atk: 0, def: 0, spa: 252, spd: 0, spe: 0 })
  })

  it('distingue los iconos de Marowak y Lycanroc aunque el nombre escrito sea idéntico', () => {
    const tables = parseArbolBulbapedia(fixture('bulbapedia.html'))
    expect(tables.find((t: any) => t.section === 'Kiawe').sets.map((s: any) => s.species)).toEqual(['marowak', 'marowakalola'])
    expect(tables.find((t: any) => t.section === 'Kukui').sets.filter((s: any) => s.species.startsWith('lycanroc')).map((s: any) => s.species)).toEqual(['lycanroc', 'lycanrocmidnight'])
  })

  it('reutiliza el parser de WikiDex y resuelve las habilidades posibles, incluida la oculta publicada', () => {
    const [kiawe] = parseArbolWikidex(fixture('wikidex.html'), { roster: [['kiawe', 'Kiawe']] })
    expect(kiawe.classEs).toBe('Capitán')
    expect(kiawe.sets).toHaveLength(1)
    expect(kiawe.sets[0].species).toBe('marowakalola')
    expect(kiawe.sets[0].abilities).toEqual(['cursedbody', 'lightningrod', 'rockhead'])
  })

  it('rechaza columnas o EV ilegibles en lugar de rellenar datos', () => {
    const html = fixture('bulbapedia.html')
    expect(() => parseArbolBulbapedia(html.replaceAll('252\n', 'desconocido\n'))).toThrow('EV ilegible')
  })
})

describe('X1: regeneración offline', () => {
  it('verifica las capturas fijadas y sus hashes sin depender de scripts/.cache', () => {
    const { text, entry } = readArbolSource('bulbapedia-Battle_Tree.html')
    expect(text).toContain('Single Battle')
    expect(entry.sha256).toMatch(/^[a-f0-9]{64}$/)
    expect(() => readArbolSource('no-existe.html')).toThrow('Fuente no fijada')
  })

  it('dos extracciones reproducen byte a byte los JSON versionados', () => {
    const one = generateArbol({ check: true })
    const two = generateArbol({ check: true })
    expect(one).toEqual(two)
    expect(one.trainersFile).toEqual(readJson('data', 'arbol', 'trainers.json'))
    expect(one.report).toEqual(readJson('data', 'arbol', 'raw', 'report.json'))
    expect(one.trainersFile.trainers).toHaveLength(14)
    expect(one.report.evTotals).toHaveLength(one.trainersFile.trainers.flatMap((t: any) => t.pool).length)
    expect(one.report.underFullEv).toEqual(one.report.evTotals.filter((s: any) => s.total < 504))
  }, 60_000)

  it('el Pikachu de Rojo es su set del PWT, con naturaleza y EV supuestos (Jose, 29/11/2026)', () => {
    const rojo = readJson('data', 'arbol', 'trainers.json').trainers.find((t: any) => t.id === 'rojo')
    const pikachu = rojo.pool.filter((s: any) => s.species === 'pikachu')
    expect(pikachu).toHaveLength(1)
    expect(pikachu[0]).toMatchObject({ source: 'completion', item: 'lightball', moves: ['volttackle', 'irontail', 'brickbreak', 'fakeout'], nature: 'jolly', verified: false })
    expect(pikachu[0].evs).toEqual({ hp: 0, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 })
    expect(pikachu[0].origin).toMatch(/PWT.*supuestos/)
    expect(readJson('data', 'arbol', 'raw', 'report.json').missingCompletions).toEqual([])
  })
})
