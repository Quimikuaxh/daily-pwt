/** Índice X4a: límites visibles [izquierda, arriba, derecha, abajo] y tamaño completo del GIF. */
export type BattleSpriteBoxes = { front: Record<string, number[]>; back: Record<string, number[]> }

/** Ajusta el contenido visible al campo provisional N2/B2; el jugador se amplía después a 2x. */
export function battleSpriteFit(box: number[], side: 'front' | 'back') {
  const [left, top, right, bottom, canvasWidth, canvasHeight] = box
  const width = right - left
  const height = bottom - top
  const scale = Math.min(1, (side === 'back' ? 72 : 88) / width, (side === 'back' ? 64 : 72) / height)
  return { width: width * scale, height: height * scale, image: {
    width: canvasWidth * scale, height: canvasHeight * scale, left: -left * scale, top: -top * scale,
  } }
}
