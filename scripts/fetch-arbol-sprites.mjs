import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { isMain } from './lib/cli.mjs'
import { fromRoot } from './lib/paths.mjs'
import { cachedResource, cropPngToContent, detectImageType, removeSpriteFlashes } from './fetch-sprites.mjs'
import { buildSpriteBoxes } from './build-sprite-boxes.mjs'
import { buildIconIndex } from './build-icon-index.mjs'
import { itemIconUrl } from './fetch-item-icons.mjs'
import { decodePng } from './lib/png.mjs'
import { ARBOL_CACHE, ARBOL_GENERATED, gen7, loadArbolAssetTargets, parseFormIconIndexes, SHOWDOWN, spriteIdOf, TRAINER_CANDIDATES } from './lib/arbol-assets.mjs'
import { toId } from './lib/dex.mjs'

const PUBLIC = fromRoot('public')
const CACHE = resolve(ARBOL_CACHE, 'sprites')
const ICON_DATA_URL = 'https://raw.githubusercontent.com/smogon/pokemon-showdown-client/master/play.pokemonshowdown.com/src/battle-dex-data.ts'
const hash = (body) => createHash('sha256').update(body).digest('hex')

export async function generateArbolSprites({ offline = false, targets = loadArbolAssetTargets(), publicDirectory = PUBLIC, cacheDirectory = CACHE, generatedDirectory = ARBOL_GENERATED } = {}) {
  const writeJson = (name, data) => writeFileSync(resolve(generatedDirectory, name), `${JSON.stringify(data, null, 2)}\n`)
  const files = {}
  const missing = []
  let totalBytes = 0
  mkdirSync(generatedDirectory, { recursive: true })
  for (const side of ['front', 'back']) mkdirSync(resolve(publicDirectory, 'sprites', 'gen7', side), { recursive: true })
  async function image(url, path, type, transform, preserve = false) {
    const target = resolve(publicDirectory, path)
    const cached = resolve(cacheDirectory, path)
    // Los objetos ya presentes pertenecen también al PWT: no se reescriben ni se les atribuye una fuente nueva.
    if (preserve && existsSync(target) && !existsSync(cached)) {
      if (detectImageType(readFileSync(target)) !== type) throw new Error(`Imagen existente inválida: ${path}`)
      return true
    }
    const body = await cachedResource(url, cached, { offline, validate: (buffer) => detectImageType(buffer) === type })
    if (!body) { missing.push({ path, url }); return false }
    mkdirSync(dirname(target), { recursive: true })
    if (!preserve || !existsSync(target)) {
      if (transform === 'gif') removeSpriteFlashes(cached, target, path.split('/').pop().slice(0, -4))
      else writeFileSync(target, transform === 'crop' ? cropPngToContent(body) : body)
    }
    const output = readFileSync(target)
    files[path] = { url, sha256: hash(output), bytes: output.length, sourceSha256: hash(body), sourceBytes: body.length,
      ...(transform === 'crop' ? { transform: 'recorte visible PNG' } : {}),
      ...(path.endsWith('/lanturn.gif') ? { transform: 'ImageMagick: fase luminosa, delay 10' } : {}) }
    totalBytes += output.length
    return true
  }
  const withBack = new Set(targets.backSpriteIds ?? targets.spriteIds)
  for (const id of targets.spriteIds) {
    for (const [side, dir] of [['front', 'ani'], ...(withBack.has(id) ? [['back', 'ani-back']] : [])]) {
      await image(`${SHOWDOWN}/sprites/${dir}/${id}.gif`, `sprites/gen7/${side}/${id}.gif`, 'gif', 'gif')
    }
  }
  for (const trainer of targets.trainers) {
    const url = TRAINER_CANDIDATES[trainer.id]
    if (!url) throw new Error(`Rival sin URL candidata: ${trainer.id}`)
    await image(url, `sprites/trainers/arbol/${trainer.sprite}.png`, 'png', 'crop')
  }
  for (const id of targets.itemIds) {
    await image(itemIconUrl(id, gen7), `sprites/items/${id}.png`, 'png', null, true)
  }
  const sheetPath = 'ui/usum/pokemonicons-sheet.png'
  const sheetOk = await image(`${SHOWDOWN}/sprites/pokemonicons-sheet.png`, sheetPath, 'png')
  const iconSource = await cachedResource(ICON_DATA_URL, resolve(cacheDirectory, 'battle-dex-data.ts'), { offline,
    validate: (body) => { parseFormIconIndexes(body.toString('utf8')); return true } })
  if (sheetOk && iconSource) {
    const raw = parseFormIconIndexes(iconSource.toString('utf8'))
    const formIcons = {}
    for (const species of targets.species) {
      const id = spriteIdOf(species)
      const value = raw[toId(id)] ?? raw[id]
      if (value !== undefined) formIcons[id] = value
      if ((species.isMega || species.forme === 'Alola') && value === undefined) throw new Error(`Forma sin índice Showdown: ${id}`)
    }
    const index = buildIconIndex({ generation: gen7, species: targets.species, formIcons, requireFormIcons: false })
    const sheet = decodePng(readFileSync(resolve(publicDirectory, sheetPath)))
    for (const [id, n] of Object.entries(index)) {
      if ((n % 12 + 1) * 40 > sheet.width || (Math.floor(n / 12) + 1) * 30 > sheet.height) throw new Error(`Icono fuera de hoja: ${id} (${n})`)
    }
    writeJson('icon-index.json', index)
  } else if (!iconSource) missing.push({ path: 'icon-index.json', url: ICON_DATA_URL })
  writeFileSync(resolve(generatedDirectory, 'sprite-boxes.json'), `${JSON.stringify(buildSpriteBoxes({ pokemonDirectory: resolve(publicDirectory, 'sprites', 'gen7'), trainerDirectory: null, substituteDirectory: null, cardBoxes: true }))}\n`)
  writeJson('sprites-manifest.json', {
    credit: 'Pokémon Showdown; Pokémon / Nintendo / Game Freak / Creatures. Objetos: PokeAPI/sprites. Recursos fan; sin licencia propia sobre Pokémon.',
    ...(iconSource ? { iconSource: { url: ICON_DATA_URL, sha256: hash(iconSource), bytes: iconSource.length } } : {}), files,
  })
  writeJson('sprites-report.json', { missing, totalBytes })
  console.log(`Árbol: ${(totalBytes / 1_000_000).toFixed(2)} MB generados (${totalBytes} bytes).`)
  // Jose aceptó unos 85 MB el 29/11/2026 (§3.4); por encima de 90 MB, volver a decidirlo con él.
  if (totalBytes > 90_000_000) console.warn('AVISO: supera 90 MB, por encima de lo aprobado; decidir con Jose antes de versionar (§3.4).')
  for (const entry of missing) console.warn(`Falta ${entry.path}: ${entry.url}`)
  // Los retratos candidatos pueden no existir. El resto incompleto requiere corregir la caché.
  return missing.filter((entry) => !entry.path.startsWith('sprites/trainers/arbol/'))
}

if (isMain(import.meta.url)) {
  const missing = await generateArbolSprites({ offline: process.argv.includes('--offline') })
  if (missing.length) process.exitCode = 1
}
