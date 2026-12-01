import type { BattleChallenge } from './battleTypes'
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'
import type { GameData } from '../../core/types'
import battleUiImages from '../../generated/battle-ui-images.json'
import { itemIconUrl, speciesSprite, trainerSideSprite, trainerSprite, trainerVsSprite } from '../common/spriteUrls'
import { uiAsset } from '../common/uiAssets'
import { PWT_STAGE, VS_EMBLEM, VS_LOGO, type Avatar } from './introAssets'

const DIGITS = Array.from({ length: 10 }, (_, digit) => digit)

/**
 * Imágenes que la caja de datos cambia en pleno combate. Un `<img>` al que se le cambia el `src` sigue pintando la imagen anterior
 * hasta que llega la nueva: sin precarga, la primera vez que sale un dígito, un color de barra o un icono de estado se ve un instante
 * el valor viejo (los PS pasan de 150 a 2 mostrando un «1» y luego el «2»). Se piden primero, desde Hoy, antes de empezar el combate.
 */
export const BATTLE_DATABOX_IMAGES: readonly string[] = [
  ...DIGITS.flatMap((digit) => [uiAsset(`digits/hp-${digit}.png`), uiAsset(`digits/level-${digit}.png`)]),
  ...['green', 'yellow', 'red'].map((color) => uiAsset(`hp/fill-${color}.png`)),
  ...['brn', 'frz', 'par', 'psn', 'slp', 'tox'].map((status) => uiAsset(`status/${status}.png`)),
]

/** Resto de gráficos de interfaz del combate (fondos de equipo y datos, placas, iconos, botones, intro, bola y destello). `npm run gen:ui-index`. */
export const BATTLE_UI_IMAGES: readonly string[] = (battleUiImages as string[]).map(uiAsset)

type ImageLike = { src: string; complete?: boolean; fetchPriority?: string; decoding?: string; decode?: () => Promise<void> }
type ImageFactory = () => ImageLike

const loaded = new Map<string, ImageLike>()

/** Pide una imagen con prioridad baja y la deja decodificada; se guarda la referencia para que el navegador no la descarte. */
function requestImage(url: string, createImage: ImageFactory, priority: 'low' | 'high' = 'low'): Promise<void> {
  const existing = loaded.get(url)
  if (existing) return existing.decode?.().catch(() => undefined) ?? Promise.resolve()
  const image = createImage()
  image.fetchPriority = priority
  image.decoding = 'async'
  image.src = url
  loaded.set(url, image)
  return image.decode?.().catch(() => undefined) ?? Promise.resolve()
}

// Sin requestIdleCallback (Safari, jsdom) se encola como microtarea: no es un temporizador y no retrasa nada visible.
const runWhenIdle = (task: () => void): void => {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') window.requestIdleCallback(task, { timeout: 2000 })
  else void Promise.resolve().then(task)
}

/** Dígitos, barras y estados enseguida; el resto de la interfaz cuando el navegador esté ocioso. No bloquea la pantalla. */
export function preloadBattleImages(createImage: ImageFactory = () => new Image()): void {
  for (const url of BATTLE_DATABOX_IMAGES) void requestImage(url, createImage)
  runWhenIdle(() => {
    for (const url of BATTLE_UI_IMAGES) void requestImage(url, createImage)
  })
  // El código de la pantalla de datos (con las descripciones) es un trozo aparte: se baja en reposo, no al abrir Datos. Solo en navegadores con requestIdleCallback.
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(() => void import('./party/SummaryScreen'))
  }
}

/** URLs de sprites del reto de hoy: frente y espalda de los 6 rivales y los 6 propios, y el entrenador rival. Nunca los del resto del pool. */
export function challengeSpriteUrls(challenge: BattleChallenge, data: GameData): string[] {
  const species = [...challenge.rivalTeam, ...challenge.playerTeam].map((set) => set.species)
  const urls = [...new Set(species)].flatMap((id) => [speciesSprite(data.dex, id, 'front'), speciesSprite(data.dex, id, 'back')])
  return [...urls.filter((url): url is string => url !== null), trainerSprite(challenge.trainer.sprite), trainerVsSprite(challenge.trainer.sprite), trainerSideSprite(challenge.trainer.sprite)]
}

/**
 * Iconos de los objetos de los 12 Pokémon del reto (ficha del objeto de los paneles laterales): sin precarga tardaban un momento en salir
 * al abrirla (Jose, 06/11/2026). Pesan unos 4 KB cada uno.
 */
export function challengeItemIconUrls(challenge: BattleChallenge): string[] {
  const items = [...challenge.rivalTeam, ...challenge.playerTeam].map((set) => set.item).filter((item): item is string => Boolean(item))
  return [...new Set(items)].map(itemIconUrl)
}

/** Tope de la espera de la intro por sus imágenes: con una que falle o una red muy lenta, el combate empieza igual. */
export const INTRO_IMAGES_TIMEOUT_MS = 4000

/** Imágenes del escenario y la pancarta VS (RF-137): fondo, escudo, logo y retrato y sprite de lado de los dos entrenadores. */
export function introImageUrls(avatar: Pick<Avatar, 'front' | 'side'>, trainerSpriteId: string): string[] {
  return [PWT_STAGE, VS_EMBLEM, VS_LOGO, avatar.front, avatar.side, trainerVsSprite(trainerSpriteId), trainerSideSprite(trainerSpriteId)]
}

/** Espera de la intro por sus imágenes; `undefined` si no hay que esperar. */
export type IntroImagesWait = (urls: string[]) => Promise<void> | void

/** La intro espera a que estén decodificadas (con prioridad alta: el combate ya está abierto), como mucho INTRO_IMAGES_TIMEOUT_MS. */
export const introImagesReady = (urls: readonly string[], createImage?: ImageFactory): Promise<void> =>
  imagesReady(urls, INTRO_IMAGES_TIMEOUT_MS, createImage, 'high')

/** Precarga los iconos de los objetos de un combate en reposo (también para repeticiones y directos, que no pasan por Hoy). */
export function preloadItemIcons(challenge: BattleChallenge, createImage: ImageFactory = () => new Image()): void {
  const urls = challengeItemIconUrls(challenge)
  runWhenIdle(() => {
    for (const url of urls) void requestImage(url, createImage)
  })
}

export function preloadChallengeSprites(challenge: BattleChallenge, data: GameData, createImage: ImageFactory = () => new Image()): void {
  const urls = [...challengeSpriteUrls(challenge, data), ...challengeItemIconUrls(challenge)]
  runWhenIdle(() => {
    for (const url of urls) void requestImage(url, createImage)
    if (data.dex.spriteMode === 'arbol') {
      void import('./usum/preloadUsumAssets').then(({ preloadUsumImages }) => preloadUsumImages(createImage))
      void import('./usum/arbolSprites3d').then(({ arbolBattleSpriteUrls }) => {
        for (const url of arbolBattleSpriteUrls(challenge, data.dex)) void requestImage(url, createImage)
      })
    }
  })
}

/** Precarga los sprites del reto de hoy cuando se muestra Hoy. */
export function usePreloadChallengeSprites(challenge: BattleChallenge, data: GameData): void {
  useEffect(() => {
    preloadChallengeSprites(challenge, data)
  }, [challenge, data])
}

/** Resuelve cuando todas están decodificadas, o al cabo de `timeoutMs` (nunca deja una pantalla sin abrir por una imagen que falla). */
export function imagesReady(urls: readonly string[], timeoutMs = 1500, createImage: ImageFactory = () => new Image(), priority: 'low' | 'high' = 'low'): Promise<void> {
  const all = Promise.all(urls.map((url) => requestImage(url, createImage, priority))).then(() => undefined)
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))
  return Promise.race([all, timeout])
}

/** `true` cuando las imágenes de una pantalla están listas: hasta entonces se mantiene la pantalla anterior en vez de enseñar la nueva a medio cargar. */
export function useImagesReady(urls: readonly string[], active: boolean): boolean {
  const key = urls.join('|')
  // Lo que nunca se pidió (no hubo precarga) no se espera: no hay nada que mejorar y se mantiene el comportamiento de siempre.
  const [readyKey, setReadyKey] = useState(() => (urls.every((url) => loaded.get(url)?.complete !== false) ? key : ''))
  useEffect(() => {
    if (!active || readyKey === key) return
    let cancelled = false
    void imagesReady(urls).then(() => {
      if (!cancelled) setReadyKey(key)
    })
    return () => {
      cancelled = true
    }
    // `urls` va resumida en `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key, readyKey])
  return readyKey === key
}

/**
 * `true` cuando todas las `<img>` dentro de `ref` han cargado (o fallado), o al cabo de `timeoutMs`. Aunque la imagen ya esté precargada,
 * una `<img>` nueva no siempre la tiene lista en el primer fotograma (sin caché HTTP, Chromium la vuelve a pedir): la pantalla se monta
 * oculta y se enseña entera, nunca con el fondo a medio cargar.
 */
export function useImagesLoadedIn(ref: RefObject<HTMLElement | null>, timeoutMs = 1500): boolean {
  const [loaded, setLoaded] = useState(false)
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || loaded) return
    const allDone = () => [...root.querySelectorAll('img')].every((image) => image.complete)
    if (allDone()) {
      setLoaded(true)
      return
    }
    const check = () => {
      if (allDone()) setLoaded(true)
    }
    root.addEventListener('load', check, true)
    root.addEventListener('error', check, true)
    const timer = setTimeout(() => setLoaded(true), timeoutMs)
    return () => {
      root.removeEventListener('load', check, true)
      root.removeEventListener('error', check, true)
      clearTimeout(timer)
    }
  }, [ref, loaded, timeoutMs])
  return loaded
}

export const PARTY_SCREEN_IMAGES: readonly string[] = BATTLE_UI_IMAGES.filter((url) => /\/(party|icons|status|digits|hp|types-blank|types|categories)\//.test(url))
export const SUMMARY_SCREEN_IMAGES: readonly string[] = BATTLE_UI_IMAGES.filter((url) => /\/(summary|types-blank|types|categories|icons|hp|status|digits)\//.test(url))
