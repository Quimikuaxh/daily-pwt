/** Contraste X3: conserva los textos USUM; informa de coincidencias, diferencias y campos sin segunda fuente. */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { JSDOM } from 'jsdom'
import { gen7 } from './build-arbol-names.mjs'
import { fromRoot } from './lib/paths.mjs'
import { isMain } from './lib/cli.mjs'
import { toId } from './lib/dex.mjs'

const RAW = fromRoot('data', 'arbol', 'raw', 'wikidex')
const REPORT = fromRoot('data', 'arbol', 'raw', 'text-contrast.json')
const normalize = (text) => text.normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('es')
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const clean = (text) => text.replace(/\s+/g, ' ').trim()
const referenceId = (text) => toId(text.normalize('NFD').replace(/\p{M}/gu, ''))

const cellText = (cell) => {
  const copy = cell.cloneNode(true)
  copy.querySelectorAll('sup, .reference, [lang="es-419"], .divmarker').forEach((node) => node.remove())
  return clean(copy.textContent)
}

/** Expande rowspan/colspan para no asignar a otra columna un nombre de idioma o una forma. */
export function tableGrid(table) {
  const spans = new Map()
  return [...table.rows].map((row) => {
    const values = []
    for (const [column, span] of spans) {
      values[column] = span.cell
      if (--span.remaining === 0) spans.delete(column)
    }
    let column = 0
    for (const cell of row.cells) {
      while (values[column]) column++
      for (let width = 0; width < cell.colSpan; width++) {
        values[column] = cell
        if (cell.rowSpan > 1) spans.set(column, { cell, remaining: cell.rowSpan - 1 })
        column++
      }
    }
    return values
  })
}

function put(map, id, value) {
  if (!id || !value) return
  const existing = map[id]
  if (!existing) map[id] = value
  else {
    const options = Array.isArray(existing) ? existing : [existing]
    if (!options.some((option) => normalize(option) === normalize(value))) map[id] = [...options, value]
  }
}

/** Solo la columna de España: las listas también contienen la variante de Hispanoamérica. */
export function parseWikidexTexts(html, kind) {
  const dom = new JSDOM(html)
  const names = Object.create(null)
  const descriptions = Object.create(null)
  try {
    for (const table of dom.window.document.querySelectorAll('.mw-parser-output table')) {
      const grid = tableGrid(table)
      if (!grid.length) continue
      const headers = grid[0].map(cellText)
      if (kind.endsWith('-names')) {
        const es = headers.findIndex((header) => /^Español\s*\(España\)$/.test(header))
        const en = headers.indexOf('Inglés')
        if (es < 0 || en < 0) continue
        for (const row of grid.slice(1)) {
          if (row[en] && row[es]) put(names, referenceId(cellText(row[en])), cellText(row[es]))
        }
      } else if (kind === 'species') {
        if (headers.join('|') !== '#|Nombre|Tipos|Japonés') continue
        for (const row of grid.slice(1)) {
          const number = Number(cellText(row[0]))
          // Las formas comparten número: el primer registro es la especie base; la app usa su nombre en todas sus formas.
          if (number > 0 && !names[number]) names[number] = row[1].querySelector('a') ? cellText(row[1].querySelector('a')) : ''
        }
      } else if (kind === 'types') {
        if (headers.join('|') !== 'Nombre|Imagen|Icono') continue
        for (const row of grid.slice(1)) put(names, clean(row[0].querySelector('i')?.textContent ?? ''), row[0].querySelector('a') ? cellText(row[0].querySelector('a')) : '')
      } else {
        const descriptionColumn = headers.indexOf('Descripción')
        if (descriptionColumn < 0) continue
        const englishColumn = headers.indexOf('Inglés')
        const nameColumn = headers.indexOf('Nombre')
        if (englishColumn < 0 && nameColumn < 0) continue
        for (const row of grid.slice(1)) {
          const english = englishColumn >= 0 ? cellText(row[englishColumn]) : clean(row[nameColumn]?.querySelector('i')?.textContent ?? '')
          if (english && row[descriptionColumn]) put(descriptions, referenceId(english), cellText(row[descriptionColumn]))
        }
      }
    }
    const record = kind.endsWith('-names') || kind === 'species' || kind === 'types' ? names : descriptions
    if (!Object.keys(record).length) throw new Error(`WikiDex: tabla vacía o estructura desconocida (${kind})`)
    return record
  } finally { dom.window.close() }
}

export function loadWikidexReferences() {
  const manifest = JSON.parse(readFileSync(`${RAW}/manifest.json`, 'utf8'))
  const references = Object.create(null)
  const historicalPages = Object.create(null)
  for (const entry of manifest.files) {
    const packed = readFileSync(`${RAW}/${entry.file}`)
    if (sha256(packed) !== entry.gzipSha256) throw new Error(`WikiDex: SHA-256 comprimido incorrecto (${entry.file})`)
    const html = gunzipSync(packed)
    if (sha256(html) !== entry.sha256) throw new Error(`WikiDex: SHA-256 incorrecto (${entry.file})`)
    if (entry.kind === 'history') {
      const dom = new JSDOM(html.toString('utf8'))
      try { historicalPages[entry.file] = normalize([...dom.window.document.querySelectorAll('.mw-parser-output p')].map((paragraph) => paragraph.textContent).join(' ')) } finally { dom.window.close() }
    } else references[entry.file.replace('.html.gz', '')] = parseWikidexTexts(html.toString('utf8'), entry.file.replace('.html.gz', ''))
  }
  return { manifest, references, historicalPages }
}

const compare = (primary, reference) => !reference ? 'not-found' : Array.isArray(reference) ? 'ambiguous' : normalize(primary) === normalize(reference) ? 'match' : 'different'
const counts = (entries) => Object.fromEntries(['match', 'different', 'not-found', 'ambiguous'].map((status) => [status, entries.filter((entry) => entry.status === status).length]))

export function contrastArbolTexts(names, descriptions, references) {
  const report = { names: {}, descriptions: {} }
  for (const category of ['species', 'moves', 'abilities', 'items', 'types']) {
    const entries = []
    const source = { moves: 'move-names', abilities: 'ability-names', items: 'item-names', species: 'species', types: 'types' }[category]
    if (!references[source]) throw new Error(`Falta la fuente WikiDex: ${source}`)
    for (const entry of gen7[category]) {
      const id = category === 'moves' ? toId(entry.name) : category === 'types' ? entry.name : entry.id
      const primary = names[category]?.[id]
      if (!primary) throw new Error(`Falta el nombre primario ${category}.${id}`)
      let reference = references[source][category === 'species' ? entry.num : category === 'types' ? entry.name : id]
      let derived = false
      if (category === 'moves' && id.startsWith('hiddenpower') && id !== 'hiddenpower') {
        const type = entry.name.slice('Hidden Power '.length)
        const base = references[source].hiddenpower
        const typeName = references.types?.[type]
        reference = base && typeName ? `${base} ${typeName}` : undefined
        derived = true
      }
      entries.push({ id, primary, reference: reference ?? null, source, status: compare(primary, reference), ...(derived ? { derived: true } : {}) })
    }
    report.names[category] = { ...counts(entries), entries }
    if (category === 'species' || category === 'types') continue
    if (!references[category]) throw new Error(`Falta la fuente WikiDex: ${category}`)
    const definitions = []
    for (const [id, primary] of Object.entries(descriptions[category])) {
      const reference = references[category][id.startsWith('hiddenpower') ? 'hiddenpower' : id]
      // Las listas son de la revisión capturada de WikiDex, no una transcripción histórica de USUM. No sustituyen al texto primario.
      definitions.push({ id, status: compare(primary, reference), primarySha256: sha256(normalize(primary)), referenceSha256: reference ? (Array.isArray(reference) ? reference.map((value) => sha256(normalize(value))) : sha256(normalize(reference))) : null })
    }
    report.descriptions[category] = { ...counts(definitions), entries: definitions }
  }
  return report
}

/** Verifica los dos extractos por índice de objeto y, si se aporta el original, por hash, bloque y línea UTF-16LE. */
export function verifyUsumNameProof(proof, original = null) {
  if (!/^[a-f0-9]{40}$/.test(proof.commit) || !/^[a-f0-9]{64}$/.test(proof.originalSha256)) throw new Error('Metadatos del volcado USUM no válidos')
  if (proof.encoding !== 'UTF-16LE' || proof.section !== 40 || !Number.isInteger(proof.sectionLine)) throw new Error('Bloque de nombres USUM no válido')
  for (const entry of proof.entries) {
    if (!entry.text || gen7.items.get(entry.id)?.num !== entry.index || entry.line !== proof.sectionLine + 2 + entry.index) throw new Error(`Extracto USUM no válido: ${entry.id}`)
  }
  if (original) {
    if (sha256(original) !== proof.originalSha256) throw new Error('SHA-256 del volcado USUM incorrecto')
    if (original[0] !== 255 || original[1] !== 254) throw new Error('BOM del volcado USUM incorrecto')
    const lines = original.toString('utf16le').replace(/^\uFEFF/, '').split(/\r?\n/)
    if (lines[proof.sectionLine - 1] !== `Text File : ${proof.section}`) throw new Error('Bloque USUM no encontrado')
    for (const entry of proof.entries) if (lines[entry.line - 1] !== entry.text) throw new Error(`Línea USUM distinta: ${entry.id}`)
  }
  return normalize(proof.entries.map((entry) => entry.text).join(' '))
}

/** Revisa las discrepancias contra notas históricas verificadas en las capturas; no cambia nombres automáticamente. */
export function reviewHistoricalNames(names, notes, pages) {
  return notes.map((note) => {
    if (!pages[note.sourceFile]?.includes(normalize(note.evidence))) throw new Error(`Evidencia histórica no encontrada: ${note.id}`)
    const primary = names[note.category]?.[note.id]
    if (!primary) throw new Error(`Falta el nombre primario ${note.category}.${note.id}`)
    return { ...note, primary, status: note.nameGen7 === null ? 'needs-edition-check' : compare(primary, note.nameGen7) }
  })
}

export function generateArbolContrast({ check = false, usumDump = null } = {}) {
  const { manifest, references, historicalPages } = loadWikidexReferences()
  const names = JSON.parse(readFileSync(fromRoot('src', 'generated', 'arbol', 'names-es.json'), 'utf8'))
  const descriptions = JSON.parse(readFileSync(fromRoot('src', 'generated', 'arbol', 'descriptions-es.json'), 'utf8'))
  const historyFile = fromRoot('data', 'arbol', 'raw', 'name-history.json')
  const historyNotes = JSON.parse(readFileSync(historyFile, 'utf8'))
  const proofFile = fromRoot('data', 'arbol', 'raw', 'usum-item-name-proof.json')
  const proof = JSON.parse(readFileSync(proofFile, 'utf8'))
  historicalPages['usum-item-name-proof.json'] = verifyUsumNameProof(proof, usumDump)
  const report = {
    dataVersion: 'arbol-text-contrast-1', primaryManifest: 'src/generated/arbol/manifest.json',
    primaryManifestSha256: sha256(readFileSync(fromRoot('src', 'generated', 'arbol', 'manifest.json'))),
    referenceManifest: 'data/arbol/raw/wikidex/manifest.json', referenceManifestSha256: sha256(readFileSync(`${RAW}/manifest.json`)),
    usumNameProof: { file: 'data/arbol/raw/usum-item-name-proof.json', sha256: sha256(readFileSync(proofFile)), commit: proof.commit, originalSha256: proof.originalSha256, url: proof.url },
    language: 'es-ES', descriptionPolicy: 'Compare captured WikiDex lists; retain USUM/SM primary text. Differences do not establish an error or a historical USUM match.',
    sources: manifest.files.map(({ file, url, revisionId, kind }) => ({ file, url, revisionId, kind: kind ?? 'table' })),
    historicalReview: { notesFile: 'data/arbol/raw/name-history.json', notesSha256: sha256(readFileSync(historyFile)), entries: reviewHistoricalNames(names, historyNotes.entries, historicalPages) },
    ...contrastArbolTexts(names, descriptions, references),
  }
  const bytes = JSON.stringify(report, null, 2) + '\n'
  if (check) {
    if (readFileSync(REPORT, 'utf8') !== bytes) throw new Error('El informe de contraste del Árbol no coincide con su regeneración.')
  } else writeFileSync(REPORT, bytes)
  return report
}

if (isMain(import.meta.url)) {
  const flags = process.argv.slice(2)
  let check = false
  let usumDump = null
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] === '--check') check = true
    else if (flags[i] === '--offline') continue
    else if (flags[i] === '--usum-dump' && flags[i + 1]) usumDump = readFileSync(flags[++i])
    else throw new Error('Uso: npm run gen:arbol-contrast -- [--offline] [--check] [--usum-dump RUTA]')
  }
  const report = generateArbolContrast({ check, usumDump })
  console.log(`Revisión histórica: ${report.historicalReview.entries.filter((entry) => entry.status === 'match').length} coinciden; ${report.historicalReview.entries.filter((entry) => entry.status === 'different').length} diferencias; ${report.historicalReview.entries.filter((entry) => entry.status === 'needs-edition-check').length} pendientes de edición.`)
  for (const kind of ['names', 'descriptions']) for (const [category, { match, different, 'not-found': missing, ambiguous }] of Object.entries(report[kind])) console.log(`${kind}.${category}: ${match} coinciden; ${different} diferencias; ${missing} sin referencia; ${ambiguous} ambiguos.`)
}
