import { USUM_BALL_ASSETS } from './usumBallAssets'
import manifest from '../../../../public/ui/usum/manifest.json'
import { imagesReady, INTRO_IMAGES_TIMEOUT_MS } from '../preloadAssets'

// El manifiesto de publicación es la fuente única: incluye menús, tipos, fuentes, escenarios y pancartas.
// Este módulo se importa solo desde el Árbol; no añade el inventario USUM a la ruta crítica del PWT.
export const USUM_UI_IMAGES = [...new Set([...Object.keys(manifest).filter(path => path.endsWith('.png')), 'pokemonicons-sheet.png'])]
  .map(path => `${import.meta.env.BASE_URL}ui/usum/${path}`).concat(Object.values(USUM_BALL_ASSETS))

export function preloadUsumImages(createImage?: Parameters<typeof imagesReady>[2]): Promise<void> {
  return imagesReady(USUM_UI_IMAGES, INTRO_IMAGES_TIMEOUT_MS, createImage)
}
