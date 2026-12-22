import { describe, it, expect } from 'vitest'
import { existsInRoot, importScript, readJson } from '../src/test-utils/paths'

type Manifest = { sources: Record<string, unknown>; music: { id: string; source: string; file: string; loopStartSec?: number; loopEndSec?: number }[]; sfx: { id: string; source: string; entry: string }[] }
type Index = Record<'music' | 'sfx', Record<string, { path: string; durationSec: number; loopStartSec?: number; loopEndSec?: number }>>
type Trainer = { id: string; category: 'leader' | 'champion'; region: string }

const manifest = (): Manifest => readJson('data', 'audio.json')
/** Índices del diario, Hoenn, Teselia y el Árbol; los demás modos permanecen fuera de la ruta crítica del diario (E2E-21). */
function fullIndex<T extends Index>(): T {
  const base = readJson<T>('src', 'generated', 'audio-index.json')
  const emerald = readJson<Index>('src', 'generated', 'emerald', 'audio-index.json')
  const unova = readJson<Index>('src', 'generated', 'unova', 'audio-index.json')
  const arbol = readJson<Index>('src', 'generated', 'arbol', 'audio-index.json')
  for (const kind of ['music', 'sfx'] as const) {
    expect(Object.keys(base[kind]).some((id) => id.startsWith('emerald-')), `${kind} del diario sin Esmeralda`).toBe(false)
    expect(Object.keys(base[kind]).some((id) => id.startsWith('unova-')), `${kind} del diario sin Teselia`).toBe(false)
    expect(Object.keys(base[kind]).some((id) => id.startsWith('arbol-')), `${kind} del diario sin el Árbol`).toBe(false)
    base[kind] = { ...base[kind], ...emerald[kind], ...unova[kind], ...arbol[kind] }
  }
  return base
}

describe('scripts/build-audio.mjs', () => {
  it('el manifiesto es válido: música por https desde el OST (la de vida baja, de un vídeo) y efectos desde el ZIP', async () => {
    const { planAudio } = await importScript('scripts/build-audio.mjs')
    const plans = planAudio(manifest())
    // Cambio de requisito (Jose, 12/11/2026): pistas de Esmeralda para la campaña de Hoenn (combate, resultado, evolución, créditos y
    // los nueve temas de ciudad de los menús), de vídeos de YouTube.
    // Teselia añade 15 pistas de los OST de B/N y N2/B2; reutiliza gym-unova y champion-unova (14/11/2026).
    // Daily Battle Tree (Jose, 29/11/2026): 10 pistas, una por tema de rival (§3.8); Aza reutiliza unova-elite.
    // Jingle de victoria del Árbol (Jose, 11/12/2026): una pista más.
    // Jefes del Team Rainbow Rocket (Jose, 16/12/2026): cinco pistas; Magno y Aquiles comparten tema.
    // Máximo (Jose, 22/12/2026): una pista más, sacada de la ROM de Rubí Omega.
    expect(plans.find((plan: { id: string }) => plan.id === 'arbol-steven')).toMatchObject({ rom: 'scripts/.cache/arbol/rom-roza', file: 'sound/bgm_sg_vs_champ_sg.dspadpcm.bcstm' })
    expect(() => planAudio({ ...manifest(), sources: { ...manifest().sources, 'rom-roza': { rom: '/fuera' } } })).toThrow(/Pista de ROM mal definida/)
    expect(plans.filter((plan: { kind: string }) => plan.kind === 'music')).toHaveLength(65)
    expect(plans.find((plan: { id: string }) => plan.id === 'emerald-gym')).toMatchObject({ video: 'https://www.youtube.com/watch?v=0j4sfjIXTA0', cacheName: 'emerald-gym.yt' })
    // Sin el pitido de vida baja: lo sustituye la música (decisión de Jose, 30/10/2026).
    // Cambio de requisito (Jose, 12/11/2026): más los 128 efectos de los ataques de Esmeralda (`gen:emerald-move-sounds`).
    expect(plans.filter((plan: { kind: string }) => plan.kind === 'sfx')).toHaveLength(160)
    // Cambio de requisito (12/11/2026): 14 efectos de Esmeralda para la campaña, del ZIP de The Sounds Resource (nombre = número de songs.h).
    expect(plans.find((plan: { id: string }) => plan.id === 'emerald-faint')).toMatchObject({ zip: 'Game Boy Advance - Pokemon Emerald - Miscellaneous - Sound Effects.zip', entry: 'emerald_0010.wav' })
    expect(plans.find((plan: { id: string }) => plan.id === 'critical-health')).toMatchObject({ video: 'https://www.youtube.com/watch?v=aLVr0VfeLmk', cacheName: 'critical-health.yt' })
    expect(() => planAudio({ ...manifest(), sources: { ...manifest().sources, 'yt-critical-health': { video: 'http://inseguro' } } })).toThrow(/Vídeo mal definido/)
    // Jose, 12/11/2026: los golpes de Esmeralda sonaban bajos; se suben 6 dB al codificarlos (`gainDb`), y un valor raro se rechaza.
    expect(plans.find((plan: { id: string }) => plan.id === 'emerald-hit-neutral')).toMatchObject({ gainDb: 6 })
    expect(plans.find((plan: { id: string }) => plan.id === 'emerald-faint')).not.toHaveProperty('gainDb')
    expect(() => planAudio({ ...manifest(), sfx: [{ ...manifest().sfx[0], gainDb: 40 }] })).toThrow(/gainDb no válido/)
    const kanto = plans.find((plan: { id: string }) => plan.id === 'gym-kanto')
    expect(kanto.url).toBe('https://archive.org/download/pkmn-bw2-soundtrack/Disc%202/04%20-%20Battle!%20(Gym%20Leader%20-%20Kanto).flac')
  })

  it('separa los índices de campaña sin filtrar metadatos ni modificar el índice de entrada', async () => {
    const { splitCampaignAudio, planAudio } = await importScript('scripts/build-audio.mjs')
    const plans = planAudio(manifest())
    const music = Object.fromEntries(plans.filter((item: { kind: string }) => item.kind === 'music').map((item: { id: string; path: string }) => [item.id, { path: item.path }]))
    const input = { music, sfx: { 'emerald-select': {}, 'menu-select': {} }, trainers: { cheren: 'rival-cheren' } }
    const { base, emerald, unova, arbol } = splitCampaignAudio(input, { aza: 'unova-elite', rojo: 'arbol-battle-tree-boss' })
    expect(Object.keys(unova.music)).toHaveLength(15)
    expect(Object.keys(base.music).some((id) => /^(emerald|unova|arbol)-/.test(id))).toBe(false)
    // El Árbol lleva sus pistas, las de otros modos que usan sus rivales (Aza, el Alto Mando de Teselia) y el mapa de temas.
    expect(Object.keys(arbol.music).filter((id) => id.startsWith('arbol-'))).toHaveLength(17)
    expect(arbol.music['unova-elite']).toEqual(unova.music['unova-elite'])
    expect(arbol.trainers).toEqual({ aza: 'unova-elite', rojo: 'arbol-battle-tree-boss' })
    expect(base.music['gym-unova']).toBeDefined()
    expect(base.music['champion-unova']).toBeDefined()
    expect(base.trainers).toEqual(input.trainers)
    expect(emerald.sfx).toEqual({ 'emerald-select': {} })
    expect(base.sfx).toEqual({ 'menu-select': {} })
    // 48 del PWT y las campañas, y 17 del Daily Battle Tree (10 temas, 29/11/2026; el jingle de victoria, 11/12/2026; 5 temas de los jefes, 16/12/2026, y el de Máximo, 22/12/2026).
    expect(Object.keys(music)).toHaveLength(65)
  })

  it('rechaza ids duplicados, ids no seguros y orígenes desconocidos', async () => {
    const { planAudio } = await importScript('scripts/build-audio.mjs')
    const base = manifest()
    const first = base.music[0]
    expect(() => planAudio({ ...base, music: [first, first] })).toThrow(/duplicado/)
    expect(() => planAudio({ ...base, music: [{ ...first, id: '../x' }] })).toThrow(/no válido/)
    expect(() => planAudio({ ...base, sfx: [{ ...base.sfx[0], source: 'inventado' }] })).toThrow(/Origen desconocido/)
    expect(() => planAudio({ ...base, music: [{ ...first, loopEndSec: undefined }] })).toThrow(/bucle/)
    expect(() => planAudio({ ...base, music: [{ ...first, loopStartSec: 30, loopEndSec: 20 }] })).toThrow(/bucle/)
  })

  // UT-75 · Puntos de bucle (DEC-57).
  it('las pistas de combate tienen puntos de bucle dentro de la pista y fuera del fundido; el jingle de victoria, no', () => {
    const index = fullIndex<Index>()
    for (const [id, entry] of Object.entries(index.music)) {
      // Jingles que suenan una vez: el del PWT y, en la campaña de Hoenn, las victorias y el Salón de la Fama (12/11/2026).
      if (['victory-pwt', 'emerald-gym-victory', 'emerald-league-victory', 'emerald-hall-of-fame', 'emerald-evolved', 'emerald-credits', 'unova-gym-victory', 'unova-hall-of-fame', 'unova-evolved', 'unova-credits', 'arbol-victory'].includes(id)) {
        expect(entry.loopStartSec, id).toBeUndefined()
        continue
      }
      if (id.startsWith('unova-')) {
        expect(entry.loopStartSec, id).toBeGreaterThanOrEqual(0)
        expect(entry.loopEndSec!, id).toBeGreaterThan(entry.loopStartSec!)
        expect(entry.loopEndSec!, id).toBeLessThan(entry.durationSec)
        continue
      }
      if (id.startsWith('emerald-town-')) {
        // Música de los menús de la campaña (12/11/2026): pistas cortas; el bucle empieza pronto y acaba antes del fundido.
        expect(entry.loopStartSec, id).toBeGreaterThan(0)
        expect(entry.loopEndSec! - entry.loopStartSec!, id).toBeGreaterThan(25)
        expect(entry.loopEndSec, id).toBeLessThan(entry.durationSec - 5)
        continue
      }
      if (id === 'emerald-evolution') {
        // La de evolución es una frase de 8 s que se repite (el vídeo es solo el bucle).
        expect(entry).toMatchObject({ loopStartSec: 18.1, loopEndSec: 26.133 })
        continue
      }
      if (id === 'critical-health') {
        // La de vida baja da la vuelta cada 10,79 s y, sin el silencio del principio, su fundido empieza en el 33,8 (decisión de Jose,
        // 30/10/2026: sin el fundido, y que suene en cuanto se pide).
        expect(entry).toMatchObject({ loopStartSec: 11.98, loopEndSec: 22.7689 })
        expect(entry.loopEndSec, id).toBeLessThan(33.8)
        continue
      }
      const { loopStartSec = NaN, loopEndSec = NaN, durationSec } = entry
      if (id === 'arbol-steven') {
        // De la ROM: el bucle es el del propio fichero, que acaba en su última muestra, sin fundido.
        expect(entry).toMatchObject({ loopStartSec: 14.4551, loopEndSec: 70.5161 })
        expect(loopEndSec, id).toBeLessThan(durationSec)
        continue
      }
      // Más de 30 s: el tema de rival de Cheren (Negro y Blanco) da la vuelta cada 38 s; los de N2/B2, cada 44 s o más.
      expect(loopEndSec - loopStartSec, id).toBeGreaterThan(30)
      expect(loopStartSec, id).toBeGreaterThan(5)
      expect(loopEndSec, id).toBeLessThan(durationSec - 10)
    }
  })

  it('cada entrenador tiene su tema (el suyo propio, o `gym-<región>` o `champion-<región>`) y todo el audio está generado', async () => {
    const { trainerMusicOf } = await importScript('scripts/build-audio.mjs')
    const index = fullIndex<Index & { trainers: Record<string, string> }>()
    const trainers = readJson<{ trainers: Trainer[] }>('data', 'trainers.json').trainers
    expect(trainers.length).toBeGreaterThan(50)
    for (const trainer of trainers) {
      expect(index.music[index.trainers[trainer.id] ?? `${trainer.category === 'leader' ? 'gym' : 'champion'}-${trainer.region}`], trainer.id).toBeDefined()
    }
    // Temas propios (Jose, 28/10/2026): Cheren, con el de Negro y Blanco. Mirto vuelve al de Iris el 25/11/2026 (cambio de requisito).
    expect(index.trainers).toEqual({ cheren: 'rival-cheren' })
    expect(() => trainerMusicOf({ ...manifest(), trainers: { mirto: 'inventado' } } as never)).toThrow(/Tema desconocido/)
    const ids = { music: manifest().music.map((item) => item.id), sfx: manifest().sfx.map((item) => item.id) }
    for (const kind of ['music', 'sfx'] as const) {
      expect(Object.keys(index[kind]).sort()).toEqual([...ids[kind]].sort())
      for (const entry of Object.values(index[kind])) {
        expect(existsInRoot('public', entry.path), entry.path).toBe(true)
        expect(entry.durationSec).toBeGreaterThan(0)
      }
    }
  })
})
