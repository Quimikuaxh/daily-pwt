import audioIndex from '../generated/audio-index.json'
import criesIndex from '../generated/cries-index.json'
import { createAudioEngine, type AudioContextLike, type AudioEngine, type AudioIndex } from './audioEngine'

/** Música y efectos de cada momento (PRD §0, «Fuentes y temas del sonido»). */
export const SFX_IDS = [
  'hit-super', 'hit-neutral', 'hit-weak', 'ball-throw', 'ball-open', 'faint',
  'menu-select', 'menu-cancel',
  'status-brn', 'status-psn', 'status-par', 'status-slp', 'status-frz', 'status-confusion',
  'berry', 'stat-up', 'stat-down',
] as const
export type SfxId = (typeof SFX_IDS)[number]
export const VICTORY_MUSIC = 'victory-pwt'
/** Suena en vez de la del rival mientras el Pokémon del jugador está en rojo (decisión de Jose, 30/10/2026; sustituye al pitido). */
export const CRITICAL_HEALTH_MUSIC = 'critical-health'
/** Suena en vez de la del rival cuando este tiene en el campo su último Pokémon (decisión de Jose, 30/10/2026; todos los rivales). */
export const LAST_POKEMON_MUSIC = 'last-pokemon'

/** Temas propios por entrenador (`trainers` de `data/audio.json`): Mirto y Cheren, con los suyos de Negro y Blanco (Jose, 28/10/2026). */
const TRAINER_MUSIC: Record<string, string> = (audioIndex as { trainers?: Record<string, string> }).trainers ?? {}

/**
 * Tema del rival: el suyo propio si lo tiene (`TRAINER_MUSIC`); si no, `gym-<región>` para líderes y `champion-<región>` para campeones
 * (los 53 tienen región, `build-audio.test.ts`). Sin región, el de Teselia.
 */
export const battleMusicFor = (trainer: { id?: string; category: 'leader' | 'champion'; region: string | null }): string =>
  (trainer.id ? TRAINER_MUSIC[trainer.id] : undefined) ?? `${trainer.category === 'leader' ? 'gym' : 'champion'}-${trainer.region ?? 'unova'}`

function browserContext(): AudioContextLike | null {
  const Context = typeof window === 'undefined' ? undefined : (window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
  return Context ? new Context() : null
}

let engine: AudioEngine | null = null

/** El motor de la página (uno solo: un `AudioContext` por pestaña). */
export function getAudio(): AudioEngine {
  engine ??= createAudioEngine({
    // Gritos aparte (`gen:cries`): los descarga Jose en local; sin ellos, el índice va vacío y no suenan. Los de Esmeralda (música,
    // efectos y gritos de la campaña) los registra la campaña al cargarse (`campaignMusic.ts`).
    index: { ...(audioIndex as AudioIndex), music: { ...(audioIndex as AudioIndex).music }, sfx: { ...(audioIndex as AudioIndex).sfx }, cries: { ...(criesIndex as AudioIndex['cries']) } },
    baseUrl: import.meta.env.BASE_URL,
    createContext: browserContext,
    fetchBytes: async (url) => {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.arrayBuffer()
    },
    unlockTarget: typeof window === 'undefined' ? null : window,
  })
  return engine
}

/** URLs de unas pistas y gritos (para guardarlos en la caché sin conexión, DEC-123). Lo que no está en el índice se omite. */
export function audioUrls(music: readonly string[], cries: readonly string[] = [], sfx: readonly string[] = []): string[] {
  const index = audioIndex as AudioIndex
  const entries = [...music.map((id) => index.music[id]), ...sfx.map((id) => index.sfx[id]), ...cries.map((id) => (criesIndex as AudioIndex['cries'])?.[id])]
  return entries.filter((entry) => entry !== undefined).map((entry) => import.meta.env.BASE_URL + entry.path)
}
