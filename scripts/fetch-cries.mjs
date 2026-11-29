import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { isMain } from './lib/cli.mjs'
import { CACHE_DIR, fromRoot } from './lib/paths.mjs'
import { encode, ffprobeDuration, SFX_ARGS, TRIM_SILENCE } from './build-audio.mjs'
import { loadTargets } from './fetch-sprites.mjs'

/**
 * Gritos de los Pokémon (decisión de Jose, 31/10/2026): los de Pokémon Showdown (`audio/cries/<id>.mp3`), solo de las especies que
 * salen en el juego (rivales y pool del jugador), en AAC como los efectos (`build-audio.mjs`), en `public/audio/cries/<spriteId>.m4a`,
 * con su índice en `src/generated/cries-index.json`. Desde la nube Showdown está bloqueado: se lanza en local (`npm run gen:cries`,
 * necesita ffmpeg). Lo ya convertido no se vuelve a bajar.
 */
const CRIES_URL = 'https://play.pokemonshowdown.com/audio/cries'
const CRIES_CACHE = resolve(CACHE_DIR, 'cries')
const OUT_DIR = fromRoot('public', 'audio', 'cries')
const INDEX_PATH = fromRoot('src', 'generated', 'cries-index.json')
const USER_AGENT = 'daily-pwt (proyecto fan; gritos)'
const PAUSE_MS = 300

/** Nombres que se prueban para un `spriteId`, en orden: el suyo, sin guion y el de la especie base (las formas comparten grito en 5.ª gen.). */
export function cryCandidates(spriteId) {
  const base = spriteId.split('-')[0]
  return [...new Set([spriteId, spriteId.replace(/-/g, ''), base])]
}

const sleep = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds))

export const isMp3 = (body) => body.length > 3 && (body.subarray(0, 3).toString('latin1') === 'ID3' || (body[0] === 0xff && (body[1] & 0xe0) === 0xe0))

export async function downloadCry(name, { cacheDirectory = CRIES_CACHE, offline = false } = {}) {
  const cached = resolve(cacheDirectory, `${name}.mp3`)
  if (existsSync(cached) && isMp3(readFileSync(cached))) return cached
  if (offline) return null
  const response = await fetch(`${CRIES_URL}/${name}.mp3`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(20_000) })
  await sleep(PAUSE_MS)
  if (!response.ok) return null
  const body = Buffer.from(await response.arrayBuffer())
  if (!isMp3(body)) throw new Error(`No es un MP3: ${name}`)
  mkdirSync(cacheDirectory, { recursive: true })
  writeFileSync(cached, body)
  return cached
}

export async function generateCries({ spriteIds, indexPath = INDEX_PATH, outDirectory = OUT_DIR, cacheDirectory = CRIES_CACHE, offline = false, sharedIndex = {}, manifestPath = null }) {
  const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : {}
  const manifest = manifestPath && existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}
  const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
  const missing = []
  mkdirSync(outDirectory, { recursive: true })
  for (const spriteId of spriteIds) {
    const target = resolve(outDirectory, `${spriteId}.m4a`)
    if ((index[spriteId] || sharedIndex[spriteId]) && existsSync(target)) continue
    let source = null
    for (const name of cryCandidates(spriteId)) {
      source = await downloadCry(name, { cacheDirectory, offline }).catch(() => null)
      if (source) break
    }
    if (!source) {
      missing.push(spriteId)
      continue
    }
    encode(source, target, SFX_ARGS, TRIM_SILENCE)
    if (manifestPath) manifest[spriteId] = { url: `${CRIES_URL}/${basename(source)}`, sourceSha256: sha256(source), sha256: sha256(target), bytes: readFileSync(target).length, codec: 'AAC 96k, 48000 Hz, estéreo; silencio recortado' }
    index[spriteId] = { path: `audio/cries/${spriteId}.m4a`, durationSec: Math.round(ffprobeDuration(target) * 1000) / 1000 }
    console.log(`  ${spriteId}`)
  }
  const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)))
  mkdirSync(resolve(indexPath, '..'), { recursive: true })
  writeFileSync(indexPath, `${JSON.stringify(sorted, null, 2)}\n`)
  if (manifestPath) writeFileSync(manifestPath, `${JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`)
  console.log(`Gritos: ${Object.keys(sorted).length} de ${spriteIds.length}.`)
  if (missing.length) {
    console.error(`Sin grito en Showdown: ${missing.join(', ')}`)
  }
  return missing
}

if (isMain(import.meta.url)) {
  const missing = await generateCries({ spriteIds: loadTargets().spriteIds })
  if (missing.length) process.exitCode = 1
}
