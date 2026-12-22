/** Render local de glTF: encuadre por silueta y metadatos de escala de combate. */
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, renameSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { fromRoot } from './lib/paths.mjs'
import { isMain } from './lib/cli.mjs'
import { cameraSettings, frameTimes, manifestJobs, selectJobs, reconcileSpriteIndex, materialDiagnosticGLSL } from './lib/model-render.mjs'

export async function renderModels({ ids = ['727', '445', 'cintia'], size = 384, fps = 30,
  brightness = 1, saturation = 1, tint = '#ffffff', manifest, includeDoubtful = false, force = false, only, diagnostic = '', output, still = false } = {}) {
  materialDiagnosticGLSL(diagnostic)
  cameraSettings('front', false, size)
  frameTimes(1, fps)
  if (![brightness, saturation].every(n => Number.isFinite(n) && n >= 0)) throw new Error('Luz y saturación deben ser finitas y positivas')
  if (!/^#[0-9a-f]{6}$/i.test(tint)) throw new Error('Tinte hexadecimal #rrggbb')
  const models = manifest ? dirname(resolve(manifest)) : fromRoot('scripts', '.cache', 'arbol', 'models')
  const manifestData = manifest ? JSON.parse(readFileSync(manifest, 'utf8')) : null
  const jobs = selectJobs(manifestData ? manifestJobs(manifestData, { includeDoubtful })
    : ids.map(id => ({ id, trainer: !/^\d+$/.test(id), sides: ['front', 'back'] })), only)
  const pipeline = createHash('sha256')
  for (const path of ['scripts/render-arbol-models.mjs', 'scripts/rom/model-render.html', 'scripts/lib/model-render.mjs', 'scripts/lib/ball-render.mjs', 'scripts/lib/model-tev.mjs', 'scripts/rom/pack_model_sprites.py']) {
    pipeline.update(readFileSync(fromRoot(...path.split('/'))))
  }
  const pipelineHash = pipeline.digest('hex')
  const out = output ? resolve(output) : diagnostic ? fromRoot('scripts', '.cache', 'arbol', 'sprites3d-diagnostics', diagnostic)
    : fromRoot('scripts', '.cache', 'arbol', 'sprites3d')
  const routes = new Map([
    ['/index.html', [fromRoot('scripts', 'rom', 'model-render.html'), 'text/html']],
    ['/tev.mjs', [fromRoot('scripts', 'lib', 'model-tev.mjs'), 'text/javascript']],
    ['/model-tev.mjs', [fromRoot('scripts', 'lib', 'model-tev.mjs'), 'text/javascript']],
    ['/ball-render.mjs', [fromRoot('scripts', 'lib', 'ball-render.mjs'), 'text/javascript']],
    ['/settings.mjs', [fromRoot('scripts', 'lib', 'model-render.mjs'), 'text/javascript']],
  ])
  for (const { id } of jobs) {
    if (!/^[a-z0-9-]+$/.test(id) || !existsSync(join(models, `${id}.gltf`))) throw new Error(`Falta glTF válido: ${id}`)
    const document = JSON.parse(readFileSync(join(models, `${id}.gltf`), 'utf8'))
    if (!document.materials?.length || document.materials.some(m => m.extras?.gfMaterial?.tev?.version !== 1)) {
      throw new Error(`glTF obsoleto sin TEV: ${id}; reextraer el lote con --pool --force`)
    }
    routes.set(`/${id}.gltf`, [join(models, `${id}.gltf`), 'model/gltf+json'])
  }
  mkdirSync(out, { recursive: true })
  let browser
  const indexPath = join(out, 'sprites.json')
  const previousSprites = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : []
  const spriteIndex = new Map((manifestData ? reconcileSpriteIndex(previousSprites, manifestData) : previousSprites)
    .map(row => [row.name, row]))
  // Escritura atómica (temporal + renombrado): un apagado a mitad del lote dejó el índice vacío y el siguiente render fallaba al leerlo.
  const saveIndex = () => {
    writeFileSync(`${indexPath}.tmp`, JSON.stringify([...spriteIndex.values()].sort((a, b) => a.name.localeCompare(b.name)), null, 2))
    renameSync(`${indexPath}.tmp`, indexPath)
  }
  // Persiste también las bajas (p. ej. Sina) aunque el lote parcial no las renderice.
  saveIndex()
  if (!jobs.length) { console.log('Sin modelos renderizables'); return }
  const sprites = []
  const results = []
  try {
    browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] })
    const page = await browser.newPage({ viewport: { width: size, height: size } })
    // Errores de compilación de shaders y avisos de la página (three.js los da por consola): sin esto un shader roto sale negro en silencio.
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) console.error(`  [página] ${message.text().slice(0, 600)}`) })
    // Interceptar recursos locales evita abrir puertos y limita la lectura a la lista de rutas.
    await page.route('http://sprites.local/**', async request => {
      const resource = routes.get(new URL(request.request().url()).pathname)
      if (!resource) return request.fulfill({ status: 404, body: '' })
      await request.fulfill({ contentType: resource[1], body: readFileSync(resource[0]) })
    })
    for (const { id, trainer, sides, track } of jobs) {
      for (const view of sides) {
        const name = `${id}-${view}`, dir = join(out, name)
        const stamp = { pipeline: pipelineHash, model: createHash('sha256').update(readFileSync(join(models, `${id}.gltf`))).digest('hex'), size, fps, brightness, saturation, tint, ...(still ? { still } : {}), ...(track ? { track } : {}), ...(diagnostic ? { diagnostic } : {}) }
        const stampPath = join(out, `${name}.render.json`)
        if (!force && existsSync(join(out, `${name}.webp`)) && existsSync(stampPath) &&
          readFileSync(stampPath, 'utf8') === JSON.stringify(stamp)) { console.log(`${name}: omitido`); results.push({ name, status: 'skipped' }); continue }
        try {
          spriteIndex.delete(name); saveIndex()
          rmSync(stampPath, { force: true })
          mkdirSync(dir, { recursive: true })
          const query = new URLSearchParams({ model: `/${id}.gltf`, view, trainer: trainer ? '1' : '0',
            size, fps, brightness, saturation, tint, diagnostic, ...(still ? { still: '1' } : {}), ...(track ? { ballTrack: JSON.stringify(track) } : {}) })
          await page.goto(`http://sprites.local/index.html?${query}`)
          await page.waitForFunction(() => window.renderDone || window.renderError, null, { timeout: 60_000 })
          const error = await page.evaluate(() => window.renderError)
          if (error) throw new Error(error)
          const info = await page.evaluate(() => window.spriteInfo)
          const times = still ? [0] : frameTimes(info.duration, fps)
          for (const [i, time] of times.entries()) {
            const data = await page.evaluate(t => window.renderFrame(t), time)
            writeFileSync(join(dir, `${String(i).padStart(4, '0')}.png`), Buffer.from(data.split(',')[1], 'base64'))
          }
          const metadata = { name, width: size, height: size, fps: times.length / info.duration,
            duration: info.duration, times, frames: times.map((_, i) => `${String(i).padStart(4, '0')}.png`),
            brightness, saturation, tint, ...info }
          writeFileSync(join(dir, 'frames.json'), JSON.stringify(metadata, null, 2))
          const packed = spawnSync('python3', [fromRoot('scripts', 'rom', 'pack_model_sprites.py'), out, name, '--individual'], { encoding: 'utf8' })
          if (packed.status !== 0) throw new Error(packed.stderr || packed.error?.message || 'Error empaquetando sprite')
          if (!existsSync(join(out, `${name}.webp`))) throw new Error('Pillow no ha generado WebP animado')
          const [entry] = JSON.parse(readFileSync(join(out, `${name}.sprite.json`), 'utf8'))
          spriteIndex.set(name, entry); saveIndex()
          writeFileSync(stampPath, JSON.stringify(stamp))
          sprites.push(name)
          console.log(`${name}: ${times.length} fotogramas`)
          results.push({ name, status: 'ok', frames: times.length })
        } catch (error) {
          results.push({ name, status: 'failure', reason: error.message })
          console.error(`${name}: ${error.message}`)
        }
        writeFileSync(join(out, 'render-report.json'), JSON.stringify(results, null, 2))
      }
    }
    writeFileSync(join(out, 'render-report.json'), JSON.stringify(results, null, 2))
    const failures = results.filter(r => r.status === 'failure').length
    console.log(`Renderizados: ${sprites.length}; omitidos: ${results.filter(r => r.status === 'skipped').length}; fallos: ${failures}`)
    if (failures) throw new Error(`${failures} lados fallidos; consulta render-report.json`)
    if (!manifest) {
      // Conserva la hoja conjunta del modo de demostración (solo unos pocos modelos).
      const packed = spawnSync('python3', [fromRoot('scripts', 'rom', 'pack_model_sprites.py'), out,
        ...results.map(r => r.name)], { encoding: 'utf8' })
      if (packed.status !== 0) throw new Error(packed.stderr || packed.error?.message || 'Error empaquetando hoja')
      console.log(packed.stdout.trim())
      saveIndex()
    }
  } finally {
    if (browser) await browser.close()
  }
}

if (isMain(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    size: { type: 'string', default: '384' }, fps: { type: 'string', default: '30' },
    brightness: { type: 'string', default: '1' }, saturation: { type: 'string', default: '1' },
    tint: { type: 'string', default: '#ffffff' },
    manifest: { type: 'string' }, 'include-doubtful': { type: 'boolean', default: false },
    force: { type: 'boolean', default: false }, only: { type: 'string' },
    diagnostic: { type: 'string', default: '' }, output: { type: 'string' },
    'pose-fija': { type: 'boolean', default: false },
  } })
  await renderModels({ ...(positionals.length ? { ids: positionals } : {}), size: Number(values.size),
    fps: Number(values.fps), brightness: Number(values.brightness), saturation: Number(values.saturation), tint: values.tint, manifest: values.manifest, includeDoubtful: values['include-doubtful'], force: values.force, only: values.only, diagnostic: values.diagnostic, output: values.output, still: values['pose-fija'] })
}
