import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { isMain } from './lib/cli.mjs'
import { CACHE_DIR, fromRoot } from './lib/paths.mjs'

const MANIFEST_PATH = fromRoot('data', 'audio.json')
const INDEX_PATH = fromRoot('src', 'generated', 'audio-index.json')
const EMERALD_INDEX_PATH = fromRoot('src', 'generated', 'emerald', 'audio-index.json')
const UNOVA_INDEX_PATH = fromRoot('src', 'generated', 'unova', 'audio-index.json')
const ARBOL_INDEX_PATH = fromRoot('src', 'generated', 'arbol', 'audio-index.json')
const AUDIO_DIR = fromRoot('public', 'audio')
const MUSIC_CACHE = resolve(CACHE_DIR, 'audio')
const SFX_CACHE = resolve(CACHE_DIR, 'sfx')
const USER_AGENT = 'daily-pwt (proyecto fan; música)'
const REQUEST_TIMEOUT_MS = 300_000

const SAFE_ID = /^[a-z0-9-]+$/
/** AAC en MP4: lo decodifican Chromium, Firefox y Safari (también iOS) con `decodeAudioData`. */
const MUSIC_ARGS = ['-vn', '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart']
export const SFX_ARGS = ['-vn', '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart']
/** Quita el silencio del principio y del final: el efecto debe sonar en cuanto se pide. */
export const TRIM_SILENCE = 'silenceremove=start_periods=1:start_threshold=-60dB,areverse,silenceremove=start_periods=1:start_threshold=-60dB,areverse'
/** Solo el del principio: una pista que debe sonar en cuanto se pide (la de vida baja); sus puntos de bucle cuentan ya sin él. */
const TRIM_LEADING_SILENCE = 'silenceremove=start_periods=1:start_threshold=-60dB'

/** El bucle de las pistas de una ROM acaba en la última muestra del fichero: un margen lo deja dentro de la pista. */
const PAD_END = 'apad=pad_dur=0.1'

/** Puntos de bucle (DEC-57): los dos o ninguno, y el final después del principio. */
function loopOf(item) {
  const { loopStartSec: start, loopEndSec: end } = item
  if (start === undefined && end === undefined) return null
  if (!(Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start)) throw new Error(`Puntos de bucle no válidos en ${item.id}`)
  return { loopStartSec: start, loopEndSec: end }
}

/**
 * Tema propio de cada entrenador que no usa el de su categoría y región (`trainers` del manifiesto, sin las claves `_…`). Cada tema
 * tiene que ser una pista de `music`.
 */
export function trainerMusicOf(manifest) {
  const music = new Set(manifest.music.map((item) => item.id))
  const entries = Object.entries(manifest.trainers ?? {}).filter(([trainerId]) => !trainerId.startsWith('_'))
  for (const [trainerId, trackId] of entries) if (!music.has(trackId)) throw new Error(`Tema desconocido para ${trainerId}: ${trackId}`)
  return Object.fromEntries(entries)
}

/** Valida el manifiesto y devuelve cada pista con su origen, su URL o entrada del ZIP y su destino en public/audio. */
export function planAudio(manifest) {
  const seen = new Set()
  const plan = (kind) => (item) => {
    if (!SAFE_ID.test(item.id ?? '')) throw new Error(`Id de audio no válido: ${JSON.stringify(item.id)}`)
    if (seen.has(`${kind}/${item.id}`)) throw new Error(`Id de audio duplicado: ${kind}/${item.id}`)
    seen.add(`${kind}/${item.id}`)
    const source = manifest.sources[item.source]
    if (!source) throw new Error(`Origen desconocido en ${kind}/${item.id}: ${item.source}`)
    const path = `audio/${kind}/${item.id}.m4a`
    // Pista que no está en ningún OST (la de vida baja): sale de un vídeo, con yt-dlp; una por origen.
    if (kind === 'music' && source.video) {
      if (!source.video.startsWith('https://')) throw new Error(`Vídeo mal definido: ${item.id}`)
      const loop = loopOf(item)
      return { kind, id: item.id, path, video: source.video, cacheName: `${item.id}.yt`, trimLeadingSilence: item.trimLeadingSilence === true, ...(loop && { loop }) }
    }
    // Pista sacada de una ROM propia (Máximo, DEC-137): la carpeta de la caché y la ruta dentro del juego.
    if (kind === 'music' && source.rom) {
      if (!source.rom.startsWith('scripts/.cache/') || !/^sound\/[\w.]+\.bcstm$/.test(item.file ?? '')) throw new Error(`Pista de ROM mal definida: ${item.id}`)
      const loop = loopOf(item)
      return { kind, id: item.id, path, rom: source.rom, file: item.file, cacheName: item.file.split('/').pop(), ...(loop && { loop }) }
    }
    if (kind === 'music') {
      if (!source.baseUrl?.startsWith('https://') || !item.file) throw new Error(`Pista mal definida: ${item.id}`)
      const loop = loopOf(item)
      return { kind, id: item.id, path, url: source.baseUrl + encodeURIComponent(item.file).replaceAll('%2F', '/'), cacheName: item.file.split('/').pop(), ...(loop && { loop }) }
    }
    if (!source.zip || !item.entry) throw new Error(`Efecto mal definido: ${item.id}`)
    // `gainDb`: subida de volumen para un efecto que suena más bajo que el resto (los golpes de Esmeralda, unos 7 dB por debajo de los del PWT).
    if (item.gainDb !== undefined && !(typeof item.gainDb === 'number' && item.gainDb > 0 && item.gainDb <= 20)) throw new Error(`gainDb no válido en ${item.id}`)
    return { kind, id: item.id, path, zip: source.zip, entry: item.entry, ...(item.gainDb && { gainDb: item.gainDb }) }
  }
  return [...manifest.music.map(plan('music')), ...manifest.sfx.map(plan('sfx'))]
}

export const ffprobeDuration = (file) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim())

/** Una página de error guardada como FLAC no debe llegar a codificarse. */
const isFlac = (file) => existsSync(file) && statSync(file).size > 4 && readFileSync(file).subarray(0, 4).toString('latin1') === 'fLaC'

async function downloadFlac(item) {
  const target = resolve(MUSIC_CACHE, item.cacheName)
  if (isFlac(target)) return target
  const response = await fetch(item.url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`HTTP ${response.status} en ${item.url}`)
  mkdirSync(MUSIC_CACHE, { recursive: true })
  writeFileSync(target, Buffer.from(await response.arrayBuffer()))
  if (!isFlac(target)) throw new Error(`No es un FLAC: ${item.url}`)
  return target
}

/** Audio del vídeo tal cual lo sirve (sin recodificar: se codifica una sola vez, al pasarlo a AAC). Necesita `yt-dlp`. */
function downloadVideoAudio(item) {
  const target = resolve(MUSIC_CACHE, item.cacheName)
  if (existsSync(target) && statSync(target).size > 0) return target
  mkdirSync(MUSIC_CACHE, { recursive: true })
  execFileSync('yt-dlp', ['-q', '--no-playlist', '-f', 'bestaudio', '-o', target, item.video], { stdio: 'inherit' })
  if (!existsSync(target)) throw new Error(`yt-dlp no ha dejado el audio de ${item.video}`)
  return target
}

/** Pista de una ROM descifrada que ya está en la caché (`scripts/rom/n3ds.py`). */
function extractRomAudio(item) {
  const target = resolve(MUSIC_CACHE, item.cacheName)
  if (existsSync(target) && statSync(target).size > 0) return target
  const folder = fromRoot(item.rom)
  const rom = existsSync(folder) && readdirSync(folder).find((name) => name.endsWith('.3ds'))
  if (!rom) throw new Error(`Falta la ROM descifrada en ${folder}`)
  mkdirSync(MUSIC_CACHE, { recursive: true })
  execFileSync('python3', [fromRoot('scripts', 'rom', 'n3ds.py'), resolve(folder, rom), '--extraer', item.file, target], { stdio: 'inherit' })
  return target
}

const musicSource = (item) => (item.rom ? extractRomAudio(item) : item.video ? downloadVideoAudio(item) : downloadFlac(item))

/** `input` es una ruta, o `pipe:0` con los bytes en `stdin`. */
export function encode(input, target, args, filter, stdin) {
  mkdirSync(dirname(target), { recursive: true })
  const ffmpegArgs = ['-v', 'error', '-y', '-i', input, ...(filter ? ['-af', filter] : []), ...args, target]
  execFileSync('ffmpeg', ffmpegArgs, { input: stdin })
}

function extractEntry(zip, entry) {
  const zipPath = resolve(SFX_CACHE, zip)
  if (!existsSync(zipPath)) throw new Error(`Falta el ZIP de efectos en ${zipPath} (descárgalo a mano, ver README «Sonido»)`)
  return execFileSync('unzip', ['-p', zipPath, entry], { maxBuffer: 1 << 28 })
}

/**
 * Tema de cada rival del Daily Battle Tree (`arbolTrainers` del manifiesto, sin las claves `_…`). Cada tema tiene que ser una pista de
 * `music`, también si es de otro modo (Aza usa la del Alto Mando de Teselia).
 */
export function arbolTrainerMusicOf(manifest) {
  const music = new Set(manifest.music.map((item) => item.id))
  const entries = Object.entries(manifest.arbolTrainers ?? {}).filter(([trainerId]) => !trainerId.startsWith('_'))
  for (const [trainerId, trackId] of entries) if (!music.has(trackId)) throw new Error(`Tema desconocido para ${trainerId} (Árbol): ${trackId}`)
  return Object.fromEntries(entries)
}

/** Prefijo de id de cada índice aparte: lo que no lleva ninguno va al del diario. */
const SPLIT_PREFIXES = { emerald: 'emerald-', unova: 'unova-', arbol: 'arbol-' }

/**
 * Separa los metadatos de campaña y del Daily Battle Tree para que no entren en la ruta crítica del diario (E2E-21). No descarga audio.
 * El índice del Árbol lleva además las pistas de otros modos que usan sus rivales y su mapa `trainers`.
 */
export function splitCampaignAudio(index, arbolTrainers = {}) {
  const base = { ...index, music: {}, sfx: {} }
  const parts = Object.fromEntries(Object.keys(SPLIT_PREFIXES).map((name) => [name, { music: {}, sfx: {} }]))
  for (const kind of ['music', 'sfx']) {
    for (const [id, entry] of Object.entries(index[kind])) {
      const name = Object.keys(SPLIT_PREFIXES).find((key) => id.startsWith(SPLIT_PREFIXES[key]))
      ;(name ? parts[name] : base)[kind][id] = entry
    }
  }
  for (const trackId of Object.values(arbolTrainers)) {
    const entry = index.music[trackId]
    if (entry) parts.arbol.music[trackId] = entry
  }
  parts.arbol.trainers = arbolTrainers
  return { base, ...parts }
}

async function main() {
  const force = process.argv.includes('--force')
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'))
  const index = { music: {}, sfx: {}, trainers: trainerMusicOf(manifest) }
  const arbolTrainers = arbolTrainerMusicOf(manifest)
  const failures = []
  for (const item of planAudio(manifest)) {
    const target = resolve(AUDIO_DIR, item.path.replace(/^audio\//, ''))
    try {
      if (force || !existsSync(target)) {
        if (item.kind === 'music') encode(await musicSource(item), target, MUSIC_ARGS, item.trimLeadingSilence ? TRIM_LEADING_SILENCE : item.rom ? PAD_END : undefined)
        else encode('pipe:0', target, SFX_ARGS, item.gainDb ? `${TRIM_SILENCE},volume=${item.gainDb}dB` : TRIM_SILENCE, extractEntry(item.zip, item.entry))
        console.log(`  ${item.path}`)
      }
      const durationSec = Math.round(ffprobeDuration(target) * 1000) / 1000
      if (item.loop && item.loop.loopEndSec >= durationSec) throw new Error(`El bucle acaba después de la pista (${durationSec} s)`)
      index[item.kind][item.id] = { path: item.path, durationSec, ...item.loop }
    } catch (error) {
      console.error(`  ${item.path}: ${error.message}`)
      failures.push(item.path)
    }
  }
  if (failures.length) {
    console.error(`Faltan ${failures.length} audios: ${failures.join(', ')}`)
    process.exitCode = 1
    return
  }
  const { base, emerald, unova, arbol } = splitCampaignAudio(index, arbolTrainers)
  for (const [path, entries] of [[INDEX_PATH, base], [EMERALD_INDEX_PATH, emerald], [UNOVA_INDEX_PATH, unova], [ARBOL_INDEX_PATH, arbol]]) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `${JSON.stringify(entries, null, 2)}\n`)
  }
  console.log('Audio completo: índices del diario, Hoenn, Teselia y el Árbol escritos por separado.')
}

if (isMain(import.meta.url)) await main()
