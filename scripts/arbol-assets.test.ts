import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fromRoot, importScript } from '../src/test-utils/paths'

const { arbolAssetTargets, gen7, parseFormIconIndexes } = await importScript('scripts/lib/arbol-assets.mjs')
const { generateArbolSprites } = await importScript('scripts/fetch-arbol-sprites.mjs')
const { cachedResource, cropPngToContent, detectImageType, removeSpriteFlashes } = await importScript('scripts/fetch-sprites.mjs')
const { itemIconUrl } = await importScript('scripts/fetch-item-icons.mjs')
const { downloadCry, generateCries, isMp3 } = await importScript('scripts/fetch-cries.mjs')
const { buildSpriteBoxes } = await importScript('scripts/build-sprite-boxes.mjs')
const { buildIconIndex } = await importScript('scripts/build-icon-index.mjs')
const { decodePng } = await importScript('scripts/lib/png.mjs')
const temporary: string[] = []
const temp = () => { const path = mkdtempSync(resolve(tmpdir(), 'arbol-assets-')); temporary.push(path); return path }
const fixture = (name: string) => readFileSync(fromRoot('scripts', 'fixtures', 'assets', name))
const put = (path: string, data: Buffer | string) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, data) }
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); temporary.splice(0).forEach((path) => rmSync(path, { recursive: true, force: true })) })

describe('recursos del Árbol sin red', () => {
  it('une los dos pools, deduplica e incluye ambas megas y Alola', () => {
    const targets = arbolAssetTargets({ trainers: [{ pool: [{ species: 'charizard', item: 'charizarditex' }] }] }, { sets: [
      { species: 'charizard', item: 'charizarditey' }, { species: 'mukalola', item: 'assaultvest' },
      { species: 'charizard', item: 'charizarditex' },
    ] })
    expect(targets.spriteIds).toEqual(['charizard', 'charizard-megax', 'charizard-megay', 'muk-alola'])
    expect(targets.itemIds).toEqual(['assaultvest', 'charizarditex', 'charizarditey'])
  })

  it('mantiene los slugs PWT y usa cristales equipados de Gen 7', () => {
    expect(itemIconUrl('leftovers')).toMatch(/\/leftovers.png$/)
    expect(itemIconUrl('charizarditex', gen7)).toMatch(/\/charizardite-x.png$/)
    expect(itemIconUrl('firiumz', gen7)).toMatch(/\/firium-z--held.png$/)
  })

  it('lee firmas reales de fixtures y recorta el PNG sin cambiarlo al repetir', () => {
    expect(detectImageType(fixture('minimo.gif'))).toBe('gif')
    expect(detectImageType(fixture('minimo.png'))).toBe('png')
    expect(detectImageType(Buffer.from('<html>Error</html>'))).toBeNull()
    const cropped = cropPngToContent(fixture('minimo.png'))
    expect(decodePng(cropped)).toMatchObject({ width: 1, height: 1 })
    expect(cropPngToContent(cropped)).toEqual(cropped)
  })

  it('offline usa caché válida, informa de ausentes y rechaza HTML sin fetch', async () => {
    const fetch = vi.fn(() => { throw new Error('No usar red') }); vi.stubGlobal('fetch', fetch)
    const cached = resolve(temp(), 'cache.gif')
    expect(await cachedResource('https://example.invalid/a.gif', cached, { offline: true })).toBeNull()
    put(cached, fixture('minimo.gif'))
    const options = { offline: true, validate: (body: Buffer) => detectImageType(body) === 'gif' }
    expect(await cachedResource('https://example.invalid/a.gif', cached, options)).toEqual(fixture('minimo.gif'))
    put(cached, '<html>Error</html>')
    await expect(cachedResource('https://example.invalid/a.gif', cached, options)).rejects.toThrow('Caché inválida')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('anti-parpadeo conserva los fotogramas luminosos y no necesita shell', () => {
    const run = vi.fn((_command: string, _args: string[]) => Buffer.from('126\n'))
    removeSpriteFlashes('/cache/lanturn.gif', '/out/lanturn.gif', 'lanturn', run)
    expect(run.mock.calls[1]?.[1]).toEqual(['/cache/lanturn.gif', '-coalesce', '-delete', Array.from({ length: 63 }, (_, i) => i * 2).join(','), '-set', 'delay', '10', '-loop', '0', '-layers', 'OptimizeTransparency', '/out/lanturn.gif'])
  })

  it('lee índices literales y sumas de Showdown sin ejecutar código', () => {
    expect(parseFormIconIndexes('export const BattlePokemonIconIndexes: {[id: string]: number} = {\n charizardmegax: 1320 + 2,\n mukalola: 1200,\n}')).toEqual({ charizardmegax: 1322, mukalola: 1200 })
    expect(() => parseFormIconIndexes('<html>Error</html>')).toThrow('BattlePokemonIconIndexes')
  })

  it('genera GIF, recorte, cajas, índice y manifiesto idénticos desde una caché pequeña', async () => {
    const fetch = vi.fn(() => { throw new Error('No usar red') }); vi.stubGlobal('fetch', fetch)
    const root = temp(); const cache = resolve(root, 'cache'); const output = resolve(root, 'public'); const generated = resolve(root, 'generated')
    for (const side of ['front', 'back']) put(resolve(cache, `sprites/gen7/${side}/pikachu.gif`), fixture('minimo.gif'))
    put(resolve(cache, 'sprites/trainers/arbol/rojo.png'), fixture('minimo.png'))
    put(resolve(cache, 'ui/usum/pokemonicons-sheet.png'), fixture('minimo.png'))
    put(resolve(cache, 'battle-dex-data.ts'), 'export const BattlePokemonIconIndexes = {\n pikachu: 0,\n}')
    put(resolve(output, 'sprites/items/leftovers.png'), fixture('minimo.png'))
    const options = { offline: true, publicDirectory: output, cacheDirectory: cache, generatedDirectory: generated,
      targets: { spriteIds: ['pikachu'], species: [gen7.species.get('pikachu')], itemIds: ['leftovers'], trainers: [{ id: 'rojo', sprite: 'rojo' }] } }
    expect(await generateArbolSprites(options)).toEqual([])
    const files = ['sprite-boxes.json', 'icon-index.json', 'sprites-manifest.json', 'sprites-report.json']
    const before = files.map((name) => readFileSync(resolve(generated, name)))
    expect(await generateArbolSprites(options)).toEqual([])
    files.forEach((name, i) => expect(readFileSync(resolve(generated, name))).toEqual(before[i]))
    expect(JSON.parse(before[0]!.toString()).front.pikachu).toEqual([0, 0, 1, 1, 1, 1])
    expect(readFileSync(resolve(output, 'sprites/items/leftovers.png'))).toEqual(fixture('minimo.png'))
    const manifest = JSON.parse(before[2]!.toString())
    expect(manifest.files['sprites/gen7/front/pikachu.gif']).toMatchObject({ bytes: fixture('minimo.gif').length, sha256: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('un retrato ausente queda informado y no detiene la generación', async () => {
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('No usar red') }))
    const root = temp(); const cache = resolve(root, 'cache'); const generated = resolve(root, 'generated')
    put(resolve(cache, 'ui/usum/pokemonicons-sheet.png'), fixture('minimo.png'))
    put(resolve(cache, 'battle-dex-data.ts'), 'const BattlePokemonIconIndexes = {\n pikachu: 0,\n}')
    expect(await generateArbolSprites({ offline: true, publicDirectory: resolve(root, 'public'), cacheDirectory: cache, generatedDirectory: generated,
      targets: { spriteIds: [], species: [], itemIds: [], trainers: [{ id: 'sina', sprite: 'sina' }] } })).toEqual([])
    expect(JSON.parse(readFileSync(resolve(generated, 'sprites-report.json'), 'utf8')).missing).toEqual([{ path: 'sprites/trainers/arbol/sina.png', url: 'https://play.pokemonshowdown.com/sprites/trainers/sina.png' }])
  })

  it('gritos offline informa ausentes y reutiliza el índice PWT sin modificarlo', async () => {
    const fetch = vi.fn(() => { throw new Error('No usar red') }); vi.stubGlobal('fetch', fetch)
    const root = temp()
    const sharedIndex = JSON.parse(readFileSync(fromRoot('src', 'generated', 'cries-index.json'), 'utf8'))
    const existingId = Object.keys(sharedIndex)[0]!
    expect(await generateCries({ spriteIds: [existingId, 'noexiste'], outDirectory: fromRoot('public', 'audio', 'cries'), indexPath: resolve(root, 'index.json'), cacheDirectory: resolve(root, 'cache'), sharedIndex, offline: true })).toEqual(['noexiste'])
    expect(JSON.parse(readFileSync(resolve(root, 'index.json'), 'utf8'))).toEqual({})
    expect(await downloadCry('mimikyu', { offline: true, cacheDirectory: root })).toBeNull()
    expect(isMp3(Buffer.from('<html>Error</html>'))).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('mantiene byte a byte las salidas por defecto del PWT', () => {
    expect(`${JSON.stringify(buildSpriteBoxes())}\n`).toBe(readFileSync(fromRoot('src', 'generated', 'sprite-boxes.json'), 'utf8'))
    expect(`${JSON.stringify(buildIconIndex())}\n`).toBe(readFileSync(fromRoot('src', 'generated', 'icon-index.json'), 'utf8'))
  })

  it('UT-272 encuadra los voladores del Árbol sin el pico del aleteo y deja igual al resto', () => {
    const generated = readFileSync(fromRoot('src', 'generated', 'arbol', 'sprite-boxes.json'), 'utf8')
    const boxes = buildSpriteBoxes({ pokemonDirectory: fromRoot('public', 'sprites', 'gen7'), trainerDirectory: null, substituteDirectory: null, cardBoxes: true })
    expect(`${JSON.stringify(boxes)}\n`).toBe(generated)
    const fit = (w: number, h: number) => Math.min(100 / w, 80 / h)
    const [x, y, right, bottom] = boxes.card.talonflame
    const [, unionY, unionWidth, unionHeight] = boxes.front.talonflame
    expect(fit(right - x, bottom - y) / fit(unionWidth, unionHeight)).toBeGreaterThan(1.3)
    expect(bottom).toBe(unionY + unionHeight)
    for (const grounded of ['garchomp', 'pyukumuku', 'snorlax']) expect(boxes.card[grounded]).toBeUndefined()
  })
})
