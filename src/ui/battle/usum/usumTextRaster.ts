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
