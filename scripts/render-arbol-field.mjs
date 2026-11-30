/**
 * Render del fondo de combate del Árbol de Combate (DEC-113): abre `scripts/rom/field-render.html` en Chromium (Playwright) con cada
 * variante de `scripts/.cache/arbol/field/<variante>.gltf` (`npm run gen:usum-field`) y la cámara y el tono de `data/arbol/field-render.json`,
 * y guarda el lienzo en `scripts/.cache/arbol/field/<variante>.png`. La página carga three.js de jsDelivr con la versión fijada: este paso
 * necesita red; la app no usa three.js.
 * Uso: npm run gen:arbol-field [-- variante ...]
 */
import { createServer } from 'node:http'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'
import { isMain } from './lib/cli.mjs'
import { fromRoot } from './lib/paths.mjs'

const FIELD_DIR = fromRoot('scripts', '.cache', 'arbol', 'field')
const PAGE = fromRoot('scripts', 'rom', 'field-render.html')
const SETTINGS = fromRoot('data', 'arbol', 'field-render.json')
const TYPES = { '.html': 'text/html; charset=utf-8', '.gltf': 'model/gltf+json' }

/** Parámetros de la página para una variante. */
export function renderQuery(variant, settings) {
  const v = settings.variants[variant]
  if (!v) throw new Error(`Variante sin ajustes de render: ${variant}`)
  const [cx, cy, cz] = v.camera
  const [tx, ty, tz] = v.target
  return new URLSearchParams({ model: `${variant}.gltf`, w: String(settings.size.width), h: String(settings.size.height), cx, cy, cz, tx, ty, tz,
    fov: String(v.fov), tint: v.tint, rune: v.rune, fire: v.fire, komo: v.komo, bg: v.background ?? '#000000' }).toString()
}

export async function renderField(variants) {
  const settings = JSON.parse(readFileSync(SETTINGS, 'utf8'))
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    const file = path === '/index.html' ? PAGE : join(FIELD_DIR, path.replace(/^\//, ''))
    if (!file.startsWith(FIELD_DIR) && file !== PAGE) return response.writeHead(403).end()
    if (!existsSync(file)) return response.writeHead(404).end()
    response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] })
  try {
    const page = await browser.newPage()
    for (const variant of variants) {
      if (!existsSync(join(FIELD_DIR, `${variant}.gltf`))) throw new Error(`Falta ${variant}.gltf: lanza antes npm run gen:usum-field -- RUTA_ROM`)
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html?${renderQuery(variant, settings)}`)
      await page.waitForFunction(() => window.renderDone === true, null, { timeout: 60_000 })
      const dataUrl = await page.evaluate(() => document.getElementById('c').toDataURL('image/png'))
      writeFileSync(join(FIELD_DIR, `${variant}.png`), Buffer.from(dataUrl.split(',')[1], 'base64'))
      console.log(`  scripts/.cache/arbol/field/${variant}.png`)
    }
  } finally {
    await browser.close()
    server.close()
  }
}

if (isMain(import.meta.url)) {
  const settings = JSON.parse(readFileSync(SETTINGS, 'utf8'))
  const requested = process.argv.slice(2)
  await renderField(requested.length ? requested : Object.keys(settings.variants))
}
