import { readFileSync } from 'node:fs'

/** Tokens `--arbol-*` de `:root` en `src/index.css` (paleta verde azulada, 16/12/2026). */
const root = readFileSync('src/index.css', 'utf8').match(/:root \{([^}]*--arbol-[^}]+)\}/)![1]
const tokens = new Map([...root.matchAll(/--(arbol-[\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map(([, name, hex]) => [name, hex.toLowerCase()]))

/** Devuelve el hexadecimal de un valor CSS: `#rrggbb` tal cual o `var(--arbol-x)` resuelto. */
export function resolveArbolColor(value: string): string {
  const literal = value.match(/^#[0-9a-fA-F]{6}$/)
  if (literal) return value.toLowerCase()
  const name = value.match(/^var\(--(arbol-[\w-]+)\)$/)?.[1]
  const hex = name && tokens.get(name)
  if (!hex) throw new Error(`Color sin resolver: ${value}`)
  return hex
}

export function relativeLuminance(hex: string): number {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722
}

export function contrastRatio(a: string, b: string): number {
  const [dark, light] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => x - y)
  return (light + .05) / (dark + .05)
}

export function hexToRgb(hex: string): string {
  return `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`
}

/** Sustituye cada `var(--arbol-x)` por su hexadecimal: jsdom no resuelve propiedades personalizadas. */
export function inlineArbolTokens(css: string): string {
  return css.replace(/var\(--arbol-[\w-]+\)/g, resolveArbolColor)
}
