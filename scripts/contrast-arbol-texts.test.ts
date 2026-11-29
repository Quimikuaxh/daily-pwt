import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { importScript, readJson } from '../src/test-utils/paths'

const { generateArbolContrast, parseWikidexTexts, contrastArbolTexts, reviewHistoricalNames, verifyUsumNameProof } = await importScript('scripts/contrast-arbol-texts.mjs')

const wrap = (body: string) => `<div class="mw-parser-output"><table>${body}</table></div>`
const header = '<tr><th>Icono</th><th>Español(España)</th><th>Español(Hispanoamérica)</th><th>Japonés</th><th>Inglés</th></tr>'

describe('X3: contraste independiente con WikiDex', () => {
  it('regenera el informe desde las capturas de tablas y de contexto histórico, con hashes y revisión de origen', () => {
    const report = generateArbolContrast({ check: true })
    expect(report.sources.filter((source: { kind: string }) => source.kind === 'table')).toHaveLength(8)
    expect(report.sources.filter((source: { kind: string }) => source.kind === 'history')).toHaveLength(12)
    expect(report.historicalReview.entries.find((entry: { id: string }) => entry.id === 'stick').nameGen7).toBe('Palo')
    expect(report.historicalReview.entries.find((entry: { id: string }) => entry.id === 'stick').status).toBe('match')
    expect(report.historicalReview.entries.every((entry: { status: string }) => entry.status === 'match')).toBe(true)
    expect(report.sources.every((source: { revisionId: number }) => Number.isInteger(source.revisionId) && source.revisionId > 0)).toBe(true)
    expect(report.names.species.match).toBe(984)
    expect(report.names.moves.match).toBe(725)
    expect(report.names.types.match).toBe(18)
    expect(report.names.items.entries.find((entry: { id: string }) => entry.id === 'pokeball').status).toBe('match')
    expect(report.descriptionPolicy).toContain('retain USUM/SM primary text')
  }, 120_000)

  it('verifica el volcado original por hash y líneas UTF-16LE y rechaza un índice de objeto incorrecto', () => {
    const lines = ['Text File : 40', '~~~~~~~~~~~~~~~', ...Array.from({ length: 234 }, () => '')]
    lines[235] = 'Revest. Metálico'
    const original = Buffer.from('\uFEFF' + lines.join('\n'), 'utf16le')
    const proof = { commit: 'a'.repeat(40), originalSha256: createHash('sha256').update(original).digest('hex'), encoding: 'UTF-16LE', section: 40, sectionLine: 1,
      entries: [{ id: 'metalcoat', index: 233, line: 236, text: 'Revest. Metálico' }] }
    expect(verifyUsumNameProof(proof, original)).toBe('revest. metálico')
    expect(() => verifyUsumNameProof(proof, Buffer.from('distinto'))).toThrow('SHA-256 del volcado USUM incorrecto')
    expect(() => verifyUsumNameProof({ ...proof, entries: [{ ...proof.entries[0], index: 232 }] })).toThrow('Extracto USUM no válido')
  })

  it('usa la columna de España y normaliza el acento del nombre inglés de Poké Ball', () => {
    const parsed = parseWikidexTexts(wrap(header + '<tr><td></td><td>Poké Ball</td><td>Pokébola</td><td>ボール</td><td>Poké Ball</td></tr>'), 'item-names')
    expect(parsed).toEqual({ pokeball: 'Poké Ball' })
    const collision = parseWikidexTexts(wrap(header + '<tr><td></td><td>Constructor ES</td><td>Constructor HA</td><td>JP</td><td>Constructor</td></tr>'), 'item-names')
    expect(collision.constructor).toBe('Constructor ES')
  })

  it('expande columnas e idiomas compartidos con rowspan/colspan sin desplazar el inglés', () => {
    const parsed = parseWikidexTexts(wrap(header + [
      '<tr><td rowspan="2"></td><td colspan="2">Nombre común</td><td>JP</td><td rowspan="2">Example</td></tr>',
      '<tr><td>Otro nombre</td><td>Variante HA</td><td>JP</td></tr>',
    ].join('')), 'item-names')
    expect(parsed).toEqual({ example: ['Nombre común', 'Otro nombre'] })
  })

  it('conserva las referencias contradictorias y rechaza una tabla vacía o con estructura desconocida', () => {
    const parsed = parseWikidexTexts(wrap(header + [
      '<tr><td></td><td>Ultra Ball</td><td>Ultrabola</td><td>JP</td><td>Ultra Ball</td></tr>',
      '<tr><td></td><td>Super Ball</td><td>Ultrabola</td><td>JP</td><td>Ultra Ball</td></tr>',
    ].join('')), 'item-names')
    expect(parsed.ultraball).toEqual(['Ultra Ball', 'Super Ball'])
    expect(() => parseWikidexTexts('<div>Error HTTP</div>', 'item-names')).toThrow('tabla vacía o estructura desconocida')
    expect(() => reviewHistoricalNames({ items: { stick: 'Puerro' } }, [{ category: 'items', id: 'stick', nameGen7: 'Palo', sourceFile: 'missing', evidence: 'Palo antes de la octava generación' }], {})).toThrow('Evidencia histórica no encontrada')
  })

  it('en los tipos separa el español de España de los rótulos regionales, antes de derivar Poder Oculto', () => {
    const parsed = parseWikidexTexts(wrap('<tr><th>Nombre</th><th>Imagen</th><th>Icono</th></tr><tr><td><a><span lang="es-419">Pelea</span><span class="divmarker">/</span><span lang="es-ES">Lucha</span></a><br><i>Fighting</i></td><td></td><td></td></tr>'), 'types')
    expect(parsed).toEqual({ Fighting: 'Lucha' })
  })

  it('no convierte diferencias o fuentes ausentes en coincidencias y no modifica los textos primarios', () => {
    const names = readJson('src', 'generated', 'arbol', 'names-es.json')
    const descriptions = readJson('src', 'generated', 'arbol', 'descriptions-es.json')
    const before = JSON.stringify({ names, descriptions })
    const references = {
      species: {}, types: {}, 'move-names': {}, 'ability-names': { airlock: 'Esclusa de Aire' },
      'item-names': { ultraball: ['Ultra Ball', 'Super Ball'] }, moves: {}, abilities: {}, items: {},
    }
    const report = contrastArbolTexts(names, descriptions, references)
    expect(report.names.moves['not-found']).toBe(725)
    expect(report.names.abilities.entries.find((entry: { id: string }) => entry.id === 'airlock').status).toBe('different')
    expect(report.names.items.entries.find((entry: { id: string }) => entry.id === 'ultraball').status).toBe('ambiguous')
    expect(JSON.stringify({ names, descriptions })).toBe(before)
    expect(() => contrastArbolTexts(names, descriptions, { ...references, 'item-names': null })).toThrow('Falta la fuente WikiDex')
  })
})
