import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { Dex } from '@pkmn/dex'
import { isMain } from './lib/cli.mjs'
import { cropImage, decodePng, encodePng, opaqueBox } from './lib/png.mjs'
import { fromRoot } from './lib/paths.mjs'
import { PWT_CACHE_DIR } from './lib/pwt-http.mjs'
import { ROSTER } from './lib/pwt-roster.mjs'

const SPRITES_DIR = fromRoot('public', 'sprites')
const SHOWDOWN_SPRITES_URL = 'https://play.pokemonshowdown.com/sprites'
const WIKIDEX_API_URL = 'https://www.wikidex.net/api.php'
const WAYBACK_URL = 'https://web.archive.org/web/2im_'
const USER_AGENT = 'daily-pwt (proyecto fan; sprites de desarrollo)'
const PAUSE_BETWEEN_REQUESTS_MS = 700
const WIKIDEX_PAUSE_MS = 5000
const MAX_RETRIES = 6
const REQUEST_TIMEOUT_MS = 20_000
const WIKIDEX_TITLES_PER_QUERY = 40

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** Valida la cabecera mágica: una página de error HTML no debe guardarse como sprite (DEC-18). */
export function detectImageType(buffer) {
  const header = buffer.subarray(0, 6).toString('latin1')
  if (header === 'GIF87a' || header === 'GIF89a') return 'gif'
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return 'png'
  return null
}

/** Ruta absoluta de destino; lanza si sale de public/sprites. */
export function resolveSpriteTarget(relativePath) {
  const target = resolve(SPRITES_DIR, relativePath)
  const fromSprites = relative(SPRITES_DIR, target)
  if (fromSprites === '' || fromSprites.startsWith('..') || resolve(fromSprites) === fromSprites) {
    throw new Error(`Ruta de sprite fuera de public/sprites: ${relativePath}`)
  }
  return target
}

const sleep = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds))

async function fetchWithRetries(url, maxRetries = MAX_RETRIES) {
  let lastProblem = 'sin respuesta'
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
      if (response.status === 429 || response.status >= 500) {
        const retryAfterSeconds = Number(response.headers.get('retry-after') ?? 12)
        lastProblem = `HTTP ${response.status}`
        await sleep((Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : 12) * 1000 + 1000 * (attempt + 1))
        continue
      }
      if (response.status === 404) return null
      if (!response.ok) throw new Error(`HTTP ${response.status} en ${url}`)
      return Buffer.from(await response.arrayBuffer())
    } catch (error) {
      if (error.message.startsWith('HTTP')) throw error
      lastProblem = error?.cause?.code ?? error.message
      await sleep(3000 * (attempt + 1))
    }
  }
  throw new Error(`Agotados los reintentos (${lastProblem}): ${url}`)
}

/** Descarga compartida: conserva originales en caché; offline nunca accede a la red. */
export async function cachedResource(url, cached, { offline = false, validate = () => true } = {}) {
  if (existsSync(cached)) {
    const body = readFileSync(cached)
    if (validate(body)) return body
    if (offline) throw new Error(`Caché inválida: ${cached}`)
  }
  if (offline) return null
  const body = await fetchWithRetries(url)
  await sleep(PAUSE_BETWEEN_REQUESTS_MS)
  if (!body) return null
  if (!validate(body)) throw new Error(`Contenido inválido: ${url}`)
  mkdirSync(dirname(cached), { recursive: true })
  writeFileSync(cached, body)
  return body
}

/** Lanturn: retiene la fase luminosa, como la corrección del PWT, sin alterar el original. */
export function removeSpriteFlashes(source, target, spriteId, run = execFileSync) {
  if (spriteId !== 'lanturn') { writeFileSync(target, readFileSync(source)); return }
  const count = Number(run('identify', ['-format', '%n\n', source]).toString().split(/\s+/)[0])
  if (!Number.isInteger(count) || count < 2) throw new Error(`GIF de Lanturn sin animación: ${source}`)
  const frames = Array.from({ length: Math.ceil(count / 2) }, (_, i) => i * 2).join(',')
  run('convert', [source, '-coalesce', '-delete', frames, '-set', 'delay', '10', '-loop', '0', '-layers', 'OptimizeTransparency', target])
}

function hasValidImage(relativePath, expectedType) {
  const target = resolveSpriteTarget(relativePath)
  return existsSync(target) && detectImageType(readFileSync(target)) === expectedType
}

/** Descarga `url` a `relativePath` si no existe ya una imagen válida. Devuelve true si el fichero queda bien. */
async function download(url, relativePath, expectedType, { retries = MAX_RETRIES } = {}) {
  if (hasValidImage(relativePath, expectedType)) return true
  const target = resolveSpriteTarget(relativePath)
  let body
  try {
    body = await fetchWithRetries(url, retries)
  } catch (error) {
    console.error(`  ${error.message}`)
    return false
  }
  if (!body) {
    console.error(`  no existe: ${url}`)
    return false
  }
  if (detectImageType(body) !== expectedType) {
    console.error(`  cabecera inválida (se esperaba ${expectedType}): ${url}`)
    return false
  }
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, body)
  return true
}

const SAFE_SPRITE_ID = /^[a-z0-9-]+$/

function assertSafeSpriteId(kind, id) {
  if (typeof id !== 'string' || !SAFE_SPRITE_ID.test(id)) throw new Error(`${kind} no válido para un nombre de fichero: ${JSON.stringify(id)}`)
  return id
}

/**
 * Formas a las que una especie cambia en mitad del combate (Pronóstico de Castform, Don Floral de Cherrim, Modo Daruma, Danza Recuerdo de
 * Meloetta…): el combate pinta la forma (`forme` de la vista) y su sprite tiene que existir (15/12/2026: Castform salía sin sprite al cambiar
 * con el tiempo). Solo las que tiene el dex de 5.ª generación del juego.
 */
export function withBattleForms(speciesIds, dex) {
  const gen5 = Dex.forGen(5)
  const out = new Set(speciesIds)
  for (const forme of gen5.species.all()) {
    if (!forme.battleOnly || !dex.species[forme.id]) continue
    const bases = [forme.battleOnly].flat().map((name) => gen5.species.get(name).id)
    if (bases.some((base) => out.has(base))) out.add(forme.id)
  }
  return out
}

export function loadTargets() {
  const dex = JSON.parse(readFileSync(fromRoot('src', 'generated', 'dex-gen5.json'), 'utf8'))
  const { trainers } = JSON.parse(readFileSync(fromRoot('data', 'trainers.json'), 'utf8'))
  const pool = JSON.parse(readFileSync(fromRoot('data', 'player-sets.json'), 'utf8'))
  const species = withBattleForms([...trainers.flatMap((t) => t.variants.flatMap((v) => v.team)), ...pool].map((set) => set.species), dex)
  const spriteIds = [...species].map((id) => assertSafeSpriteId('spriteId', dex.species[id].spriteId)).sort()
  for (const trainer of trainers) assertSafeSpriteId('sprite de entrenador', trainer.sprite)
  return { spriteIds, trainers }
}

/**
 * Las 649 especies de la locke de N2/B2 (PRD §0, 14/11/2026: sprites animados para todas, como el diario), con su sprite de Showdown.
 * Las que ya tiene el diario no se vuelven a bajar.
 */
export function loadN2b2Targets() {
  const dex = JSON.parse(readFileSync(fromRoot('src', 'generated', 'dex-gen5.json'), 'utf8'))
  const { species } = JSON.parse(readFileSync(fromRoot('data', 'nuzlocke', 'unova-n2b2-progression.json'), 'utf8'))
  return [...withBattleForms(Object.keys(species), dex)].map((id) => assertSafeSpriteId('spriteId', dex.species[id].spriteId)).sort()
}

/** Los 13 rivales de la locke de N2/B2 (`<Nombre>_N2B2.gif` de WikiDex); los que ya tiene el diario no se vuelven a bajar. */
export function loadN2b2Rivals() {
  const { encounters } = JSON.parse(readFileSync(fromRoot('data', 'nuzlocke', 'unova-n2b2.json'), 'utf8'))
  return encounters.map((encounter) => ({ id: encounter.id, nameEs: encounter.nameEs, sprite: assertSafeSpriteId('sprite de entrenador', encounter.id) }))
}

async function fetchPokemonSprites(spriteIds) {
  const failures = []
  for (const spriteId of spriteIds) {
    for (const [side, directory] of [['front', 'gen5ani'], ['back', 'gen5ani-back']]) {
      const relativePath = `pokemon/${side}/${spriteId}.gif`
      if (hasValidImage(relativePath, 'gif')) continue
      const ok = await download(`${SHOWDOWN_SPRITES_URL}/${directory}/${spriteId}.gif`, relativePath, 'gif')
      if (!ok) failures.push(`${side}/${spriteId}`)
      await sleep(PAUSE_BETWEEN_REQUESTS_MS)
    }
  }
  return failures
}

/**
 * Recorta un PNG a sus píxeles visibles. El muñeco de Showdown viene centrado en un lienzo de 96x96 con márgenes transparentes; los GIF de
 * los Pokémon vienen ya recortados y la UI apoya el borde inferior de la imagen en la plataforma, así que el muñeco debe venir igual.
 * Idempotente: un PNG ya recortado no cambia.
 */
export function cropPngToContent(buffer) {
  const image = decodePng(buffer)
  const box = opaqueBox(image)
  if (!box || (box[0] === 0 && box[1] === 0 && box[2] === image.width && box[3] === image.height)) return buffer
  return encodePng(cropImage(image, box))
}

/** El muñeco del sustituto de 5.ª gen. (Showdown), de frente y de espaldas, recortado: public/sprites/substitute/{front,back}.png. */
async function fetchSubstituteSprites() {
  const failures = []
  for (const [side, directory] of [['front', 'gen5'], ['back', 'gen5-back']]) {
    const relativePath = `substitute/${side}.png`
    if (!hasValidImage(relativePath, 'png')) {
      const ok = await download(`${SHOWDOWN_SPRITES_URL}/substitutes/${directory}/substitute.png`, relativePath, 'png')
      await sleep(PAUSE_BETWEEN_REQUESTS_MS)
      if (!ok) {
        failures.push(relativePath)
        continue
      }
    }
    const target = resolveSpriteTarget(relativePath)
    const original = readFileSync(target)
    const cropped = cropPngToContent(original)
    if (cropped !== original) writeFileSync(target, cropped)
  }
  return failures
}

/**
 * URLs del CDN de WikiDex que aparecen en las páginas de entrenadores ya descargadas por `gen:pwt-raw`
 * (scripts/.cache/pwt/wikidex__*.html): permiten localizar los sprites sin la API, que a veces da error.
 * Clave: nombre de fichero decodificado (`Lt._Surge_N2B2.gif`).
 */
function cdnUrlsFromCachedWikidexPages() {
  const urlByFileName = new Map()
  if (!existsSync(PWT_CACHE_DIR)) return urlByFileName
  for (const pageName of readdirSync(PWT_CACHE_DIR).filter((name) => name.startsWith('wikidex__'))) {
    const html = readFileSync(resolve(PWT_CACHE_DIR, pageName), 'utf8')
    for (const match of html.matchAll(/https?:\/\/images\.wikidexcdn\.net\/mwuploads\/wikidex\/[^"' ]+?\/([^/"' ]+_N2B2(?:_mini)?\.(?:gif|png))/g)) {
      urlByFileName.set(decodeURIComponent(match[1]), match[0])
    }
  }
  return urlByFileName
}

/** Nombre del fichero de WikiDex: el encabezado de su página si difiere del nombre en español («Lt. Surge»). */
function wikidexFileStem(trainer) {
  const rosterEntry = ROSTER.find((entry) => entry.id === trainer.id)
  return (rosterEntry?.wikidexHeading ?? trainer.nameEs).replace(/ /g, '_')
}

/**
 * Nombres del sprite de mapa en WikiDex, por orden: `<Nombre>_N2B2_mini.png` y, para los de Teselia, que WikiDex guarda con otro nombre,
 * `<Nombre>_mini_NB.png` (Mirto, Cintia; antes que `_mini`, que en Cintia es el de otra región) y `<Nombre>_mini.png` (Millo, Aloe…).
 */
export const miniFileCandidates = (stem) => [`${stem}_N2B2_mini.png`, `${stem}_mini_NB.png`, `${stem}_mini.png`]

/**
 * WikiDex: <Nombre>_N2B2.gif y su sprite de mapa (`miniFileCandidates`). La URL del CDN sale de las páginas en caché y, si falta, de la API;
 * si el CDN no responde (images.wikidexcdn.net no es alcanzable desde algunas redes) se usa la copia de Internet Archive de esa misma URL.
 */
async function fetchTrainerSprites(trainers) {
  const files = trainers
    .flatMap((trainer) => [
      { wikiFiles: [`${wikidexFileStem(trainer)}_N2B2.gif`], relativePath: `trainers/${trainer.sprite}.gif`, type: 'gif' },
      { wikiFiles: miniFileCandidates(wikidexFileStem(trainer)), relativePath: `trainers/${trainer.sprite}-mini.png`, type: 'png' },
    ])
    .filter((file) => !hasValidImage(file.relativePath, file.type))
  const urlByFileName = cdnUrlsFromCachedWikidexPages()
  const namesWithoutUrl = files.flatMap((file) => file.wikiFiles).filter((name) => !urlByFileName.has(name))
  // La API de MediaWiki admite como mucho 50 títulos por consulta.
  for (let start = 0; start < namesWithoutUrl.length; start += WIKIDEX_TITLES_PER_QUERY) {
    const titles = namesWithoutUrl.slice(start, start + WIKIDEX_TITLES_PER_QUERY).map((name) => `Archivo:${name}`).join('|')
    const query = `${WIKIDEX_API_URL}?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url&titles=${encodeURIComponent(titles)}`
    try {
      const answer = JSON.parse((await fetchWithRetries(query, 2)).toString('utf8'))
      for (const page of answer.query.pages) {
        const url = page.imageinfo?.[0]?.url
        if (url) urlByFileName.set(page.title.replace(/^Archivo:/, '').replace(/ /g, '_'), url)
      }
    } catch (error) {
      console.error(`  la API de WikiDex no respondió con JSON (${error.message})`)
    }
    await sleep(WIKIDEX_PAUSE_MS)
  }

  const failures = []
  for (const file of files) {
    // El primer nombre que existe en WikiDex.
    const cdnUrl = file.wikiFiles.map((name) => urlByFileName.get(name)).find(Boolean)
    let ok = false
    if (cdnUrl) {
      ok = await download(cdnUrl, file.relativePath, file.type, { retries: 1 })
      if (!ok) ok = await download(`${WAYBACK_URL}/${cdnUrl}`, file.relativePath, file.type)
    }
    if (!ok) failures.push(file.relativePath)
    await sleep(WIKIDEX_PAUSE_MS)
  }
  return failures
}

async function fetchAll() {
  const { spriteIds, trainers } = loadTargets()
  console.log(`Pokémon: ${spriteIds.length} especies; entrenadores: ${trainers.length}`)
  const pokemonFailures = await fetchPokemonSprites(spriteIds)
  const trainerFailures = await fetchTrainerSprites(trainers)
  const substituteFailures = await fetchSubstituteSprites()
  return [...pokemonFailures, ...trainerFailures, ...substituteFailures]
}

// `--substitute`: solo el muñeco del sustituto (el resto tarda por los iconos de WikiDex que faltan).
// `--n2b2`: solo lo de la locke de N2/B2: las 649 especies y sus 13 rivales.
// `--pokemon`: solo los Pokémon del diario y de la locke de N2/B2 (con sus formas de combate); los que ya están no se vuelven a bajar.
if (isMain(import.meta.url)) {
  const failures = process.argv.includes('--substitute') ? await fetchSubstituteSprites()
    : process.argv.includes('--pokemon') ? await fetchPokemonSprites([...new Set([...loadTargets().spriteIds, ...loadN2b2Targets()])].sort())
    : process.argv.includes('--n2b2') ? [...await fetchPokemonSprites(loadN2b2Targets()), ...await fetchTrainerSprites(loadN2b2Rivals())] : await fetchAll()
  if (failures.length) {
    console.error(`Faltan ${failures.length} sprites: ${failures.join(', ')}`)
    process.exitCode = 1
  } else {
    console.log('Sprites completos.')
  }
}
