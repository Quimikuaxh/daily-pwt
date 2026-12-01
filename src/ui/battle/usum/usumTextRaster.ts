/** Píxeles transparentes interiores del atlas que el contorno debe dejar libres. */
export function transparentCounters({ data, width, height }: Pick<ImageData, 'data' | 'width' | 'height'>): [number, number][] {
  const outside = new Uint8Array(width * height)
  const queue: number[] = []
  const visit = (x: number, y: number) => {
    const index = y * width + x
    if (outside[index] || data[index * 4 + 3] !== 0) return
    outside[index] = 1
    queue.push(index)
  }
  for (let x = 0; x < width; x++) { visit(x, 0); visit(x, height - 1) }
  for (let y = 0; y < height; y++) { visit(0, y); visit(width - 1, y) }
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i] % width
    const y = Math.floor(queue[i] / width)
    if (x > 0) visit(x - 1, y)
    if (x + 1 < width) visit(x + 1, y)
    if (y > 0) visit(x, y - 1)
    if (y + 1 < height) visit(x, y + 1)
  }
  const counters: [number, number][] = []
  for (let i = 0; i < outside.length; i++) {
    if (!outside[i] && data[i * 4 + 3] === 0) counters.push([i % width, Math.floor(i / width)])
  }
  return counters
}

/**
 * Afila el borde de una máscara ampliada: la cobertura interpolada pasa a una rampa centrada en 0,5 de un píxel físico de ancho
 * (`scale` = píxeles físicos por píxel del atlas). Solo toca el alfa; el color ya es el de la tinta.
 */
export function sharpenCoverage(context: Pick<CanvasRenderingContext2D, 'getImageData' | 'putImageData'>, width: number, height: number, scale: number) {
  if (scale <= 1.05) return
  const image = context.getImageData(0, 0, width, height)
  sharpenAlpha(image.data, scale)
  context.putImageData(image, 0, 0)
}

/** Rampa de alfa centrada en 0,5 con pendiente `scale`, para valores de 0 a 255. */
export function sharpenAlpha(data: Uint8ClampedArray, scale: number) {
  for (let i = 3; i < data.length; i += 4) {
    const a = data[i]
    if (a === 0 || a === 255) continue
    data[i] = Math.max(0, Math.min(255, Math.round((a - 127.5) * scale + 127.5)))
  }
}
