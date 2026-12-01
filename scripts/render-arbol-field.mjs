/**
 * Render del fondo de combate del Árbol de Combate (DEC-113): abre `scripts/rom/field-render.html` en Chromium (Playwright) con cada
 * variante de `scripts/.cache/arbol/field/<variante>.gltf` (`npm run gen:usum-field`) y la cámara y el tono de `data/arbol/field-render.json`,
 * y guarda el lienzo en `scripts/.cache/arbol/field/<variante>.png`. La página carga three.js de jsDelivr con la versión fijada: este paso
 * necesita red; la app no usa three.js.
 * Uso: npm run gen:arbol-field [-- variante ...]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { chromium } from 'playwright'
import { isMain } from './lib/cli.mjs'
import { fromRoot } from './lib/paths.mjs'

const FIELD_DIR = fromRoot('scripts', '.cache', 'arbol', 'field')
const PAGE = fromRoot('scripts', 'rom', 'field-render.html')
const SETTINGS = fromRoot('data', 'arbol', 'field-render.json')

/** Parámetros de la página para una variante. */
export function renderQuery(variant, settings) {
  const v = settings.variants[variant]
  if (!v) throw new Error(`Variante sin ajustes de render: ${variant}`)
  const [cx, cy, cz] = v.camera
  const [tx, ty, tz] = v.target
  return new URLSearchParams({ model: `${variant}.gltf`, w: String(settings.size.width), h: String(settings.size.height), cx, cy, cz, tx, ty, tz,
    fov: String(v.fov), tint: v.tint, rune: v.rune, fire: v.fire, komo: v.komo, bg: v.background ?? '#000000',
    ...(v.skyTop ? { skyTop: v.skyTop, skyHorizon: v.skyHorizon } : {}),
    ...(v.environment ? { near: `${variant}-near.gltf`, far: `${variant}-far.gltf` } : {}) }).toString()
}

export async function renderField(variants) {
  const settings = JSON.parse(readFileSync(SETTINGS, 'utf8'))
  // Igual que el render de modelos: rutas interceptadas, sin escuchar en un puerto.
  const routes = new Map([
    ['/index.html', [PAGE, 'text/html; charset=utf-8']],
    ['/model-tev.mjs', [fromRoot('scripts', 'lib', 'model-tev.mjs'), 'text/javascript']],
  ])
  for (const variant of variants) {
    renderQuery(variant, settings)
    for (const suffix of ['', ...(settings.variants[variant].environment ? ['-near', '-far'] : [])]) {
      const name = `${variant}${suffix}.gltf`, file = join(FIELD_DIR, name)
      if (!existsSync(file)) throw new Error(`Falta ${name}: lanza antes npm run gen:usum-field -- RUTA_ROM`)
      routes.set(`/${name}`, [file, 'model/gltf+json'])
    }
  }
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] })
  try {
    const page = await browser.newPage()
    page.on('console', message => { if (message.type() === 'error') console.error(`[campo] ${message.text().slice(0, 600)}`) })
    await page.route('http://field.local/**', async request => {
      const resource = routes.get(new URL(request.request().url()).pathname)
      return resource ? request.fulfill({ contentType: resource[1], body: readFileSync(resource[0]) })
        : request.fulfill({ status: 404, body: '' })
    })
    for (const variant of variants) {
      await page.goto(`http://field.local/index.html?${renderQuery(variant, settings)}`)
      await page.waitForFunction(() => window.renderDone || window.renderError, null, { timeout: 60_000 })
      const error = await page.evaluate(() => window.renderError)
      if (error) throw new Error(error)
      const dataUrl = await page.evaluate(() => document.getElementById('c').toDataURL('image/png'))
      writeFileSync(join(FIELD_DIR, `${variant}.png`), Buffer.from(dataUrl.split(',')[1], 'base64'))
      console.log(`  scripts/.cache/arbol/field/${variant}.png`)
    }
  } finally {
    await browser.close()
  }
  if (Object.keys(settings.variants).every(variant => variants.includes(variant))) {
    const sheet = spawnSync('python3', [fromRoot('scripts', 'rom', 'field_proposal.py'), 'field'], { encoding: 'utf8' })
    if (sheet.status !== 0) throw new Error(sheet.stderr || sheet.error?.message || 'Error generando la comparativa')
    console.log(sheet.stdout.trim())
  }
}

if (isMain(import.meta.url)) {
  const settings = JSON.parse(readFileSync(SETTINGS, 'utf8'))
  const requested = process.argv.slice(2)
  await renderField(requested.length ? requested : Object.keys(settings.variants))
}
