import { consoleScale, CONSOLE_FRAME_X, CONSOLE_FRAME_Y, MAX_SIDE_ZOOM, OUTER_MARGIN, type StageScale } from '../useStageScale'

export const USUM_SIDE_PANEL_WIDTH = 380
export const USUM_STAGE_HEIGHT = 484
export const USUM_STACKED_HEIGHT = 544

/** La 3DS admite bajar de x1: 400 px lógicos deben caber en móviles de 360 px, sin comprimir solo una pantalla. */
export function usumStageScaleFor(width: number, height: number): StageScale {
  const availableHeight = Math.max(1, height - 84 - OUTER_MARGIN)
  const fit = (w: number, h: number) => consoleScale(Math.max(1, w), availableHeight, 400, h, 0.01)
  const scale = fit(width, USUM_STACKED_HEIGHT)
  const panelsWidth = width - 2 * (USUM_SIDE_PANEL_WIDTH + 20) - 16
  // Con paneles de 380 px, 1280 px aún permiten la consola a tamaño nativo.
  const panelsScale = fit(panelsWidth, USUM_STAGE_HEIGHT)
  const panels = panelsWidth >= 400
  const used = panels ? panelsScale : scale
  const frame = panels && panelsWidth - 400 * used >= 2 * CONSOLE_FRAME_X && height - USUM_STAGE_HEIGHT * used - 84 >= 2 * CONSOLE_FRAME_Y
  return {
    scale: used, wide: panels, frame, layout: panels ? 'panels' : 'stacked',
    sideZoom: panels ? Math.max(1, Math.min(MAX_SIDE_ZOOM, (width - 400 * used - 56 - (frame ? 2 * CONSOLE_FRAME_X : 0)) / (2 * USUM_SIDE_PANEL_WIDTH), (height - OUTER_MARGIN) / 700)) : 1,
  }
}
