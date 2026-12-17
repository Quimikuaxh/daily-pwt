import { test, expect } from '@playwright/test'
import { BattlePage } from './pages/BattlePage'
import { TodayPage } from './pages/TodayPage'
import { DEFAULT_SCENARIO, scenarioQuery } from './support'

// DEC-123 · PRD §0 «Jugar sin conexión». El resto de specs bloquean el service worker (playwright.config.ts); este lo deja instalarse.
test.use({ serviceWorkers: 'allow' })

const QUERY = `./?${scenarioQuery(DEFAULT_SCENARIO)}&seed=a&ai=trivial`

test.describe('Sin conexión', () => {
  test('E2E-94 tras abrir la web con red, sin conexión carga y se juega el oficial de hoy', async ({ page, context, browserName }) => {
    test.skip(browserName === 'webkit', 'Playwright no simula sin conexión con service worker en webkit')
    test.setTimeout(120_000)
    const today = new TodayPage(page)
    await page.goto(QUERY)
    await today.challengeNumber.waitFor()
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 60_000 }).toBe(true)
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.offlineReady), { timeout: 60_000 }).toBe('1')

    await context.setOffline(true)
    await page.reload()
    await today.challengeNumber.waitFor()
    await expect(page.getByText('Sin conexión', { exact: true })).toBeVisible()
    await today.leadButtons.nth(0).click()
    await today.fightButton.click()
    const battle = new BattlePage(page)
    await battle.root.waitFor()
    await battle.maxSpeed()
    await battle.decide()
    await battle.waitForActionOrResult()
    // Los sprites del combate se pintan (vienen de la caché).
    const broken = await page.evaluate(() => [...document.images].filter((img) => img.complete && img.naturalWidth === 0 && img.src).map((img) => img.src))
    expect(broken).toEqual([])
  })
})

test.describe('Sin conexión: preparar un modo', () => {
  test('E2E-95 «Preparar sin conexión» de la Torre descarga su paquete, se puede cancelar y después se sirve sin red', async ({ page, context, browserName }) => {
    test.skip(browserName === 'webkit', 'Playwright no simula sin conexión con service worker en webkit')
    test.setTimeout(180_000)
    const today = new TodayPage(page)
    await page.goto(QUERY)
    await today.challengeNumber.waitFor()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 60_000 }).toBe(true)
    await page.getByRole('button', { name: /Modos de juego/ }).first().click()
    await page.getByRole('button', { name: /^Preparar Torre Batalla para jugar sin conexión \(\d+\sMB\)$/ }).click()
    await page.getByRole('button', { name: 'Cancelar la descarga de Torre Batalla' }).click()
    const prepare = page.getByRole('button', { name: /^Preparar Torre Batalla para jugar sin conexión/ })
    await expect(prepare).toBeVisible()
    await prepare.click()
    await expect(page.getByRole('button', { name: 'Torre Batalla: listo para jugar sin conexión. Borrar la descarga' })).toBeVisible({ timeout: 150_000 })

    await context.setOffline(true)
    // Un sprite y una pista que el reto de hoy no usa, servidos desde la caché.
    const statuses = await page.evaluate(() => Promise.all(['sprites/pokemon/front/pikachu.gif', 'audio/music/gym-sinnoh.m4a'].map((path) => fetch(path).then((response) => response.status, () => 0))))
    expect(statuses).toEqual([200, 200])
  })
})

test.describe('Sin conexión: actualizaciones', () => {
  test('E2E-96 una copia guardada anticuada (huella distinta de la del manifiesto) se vuelve a descargar al abrir la web con red', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Mismo motivo que E2E-94')
    test.setTimeout(120_000)
    const today = new TodayPage(page)
    await page.goto(QUERY)
    await today.challengeNumber.waitFor()
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.offlineReady), { timeout: 60_000 }).toBe('1')
    // Simula una versión anterior de un sprite del reto: otro contenido y otra huella.
    const url = await page.evaluate(async () => {
      const cache = await caches.open('daily-pwt-recursos')
      const keys = await cache.keys()
      const sprite = keys.find((request) => /\/sprites\/pokemon\/front\//.test(request.url))!.url
      await cache.put(sprite, new Response('viejo', { headers: { 'x-daily-pwt-hash': '0000000000' } }))
      return sprite
    })
    await page.reload()
    await today.challengeNumber.waitFor()
    const expected = await page.evaluate(async (target) => {
      const manifest = await (await fetch('offline-packs.json')).json() as { files: Record<string, [string, number]> }
      return manifest.files[new URL(target).pathname.replace(/^\//, '')][0]
    }, url)
    expect(expected).toMatch(/^[0-9a-f]{10}$/)
    await expect.poll(() => page.evaluate(async (target) => (await (await caches.open('daily-pwt-recursos')).match(target))?.headers.get('x-daily-pwt-hash'), url), { timeout: 60_000 }).toBe(expected)
    const size = await page.evaluate(async (target) => (await (await (await caches.open('daily-pwt-recursos')).match(target))!.arrayBuffer()).byteLength, url)
    expect(size).toBeGreaterThan(100)
  })
})

test.describe('Sin conexión: borrar un modo', () => {
  test('E2E-97 borrar la descarga de la Torre quita sus ficheros de la caché pero conserva los del reto de hoy', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Mismo motivo que E2E-94')
    test.setTimeout(180_000)
    const today = new TodayPage(page)
    await page.goto(QUERY)
    await today.challengeNumber.waitFor()
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.offlineReady), { timeout: 60_000 }).toBe('1')
    const cached = () => page.evaluate(async () => (await (await caches.open('daily-pwt-recursos')).keys()).map((request) => request.url))
    const todaySprites = (await cached()).filter((url) => /\/sprites\/pokemon\/front\//.test(url))
    expect(todaySprites.length).toBeGreaterThan(0)

    await page.getByRole('button', { name: /Modos de juego/ }).first().click()
    await page.getByRole('button', { name: /^Preparar Torre Batalla para jugar sin conexión/ }).click()
    const remove = page.getByRole('button', { name: 'Torre Batalla: listo para jugar sin conexión. Borrar la descarga' })
    await expect(remove).toBeVisible({ timeout: 150_000 })
    expect((await cached()).some((url) => url.endsWith('/sprites/pokemon/front/pikachu.gif'))).toBe(true)

    // Cancelar no borra nada; Escape cierra solo la confirmación, no Modos.
    await remove.click()
    await page.getByRole('dialog', { name: 'Borrar la descarga' }).getByRole('button', { name: 'Cancelar' }).click()
    await remove.click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Borrar la descarga' })).toHaveCount(0)
    await expect(remove).toBeVisible()

    await remove.click()
    await page.getByRole('dialog', { name: 'Borrar la descarga' }).getByRole('button', { name: 'Borrar', exact: true }).click()
    await expect(page.getByRole('button', { name: /^Preparar Torre Batalla para jugar sin conexión \(\d+\sMB\)$/ })).toBeVisible({ timeout: 30_000 })
    const after = await cached()
    expect(after.some((url) => url.endsWith('/sprites/pokemon/front/pikachu.gif') || url.includes('/audio/music/gym-sinnoh'))).toBe(false)
    expect(todaySprites.filter((url) => !after.includes(url))).toEqual([])
  })
})

test.describe('Sin conexión: tamaño de una actualización', () => {
  test('E2E-98 con un modo preparado y un fichero anticuado, el ⬇ enseña solo lo que falta (KB), no el paquete entero', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Mismo motivo que E2E-94')
    test.setTimeout(180_000)
    const today = new TodayPage(page)
    await page.goto(QUERY)
    await today.challengeNumber.waitFor()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 60_000 }).toBe(true)
    const modes = page.getByRole('button', { name: /Modos de juego/ }).first()
    await modes.click()
    await page.getByRole('button', { name: /^Preparar Nuzlocke de Hoenn para jugar sin conexión \(\d+\sMB\)$/ }).click()
    await expect(page.getByRole('button', { name: 'Nuzlocke de Hoenn: listo para jugar sin conexión. Borrar la descarga' })).toBeVisible({ timeout: 150_000 })
    await page.getByRole('button', { name: 'Cerrar' }).click()
    // Simula una versión nueva de un grito de Hoenn: la copia guardada lleva otra huella.
    await page.evaluate(async () => {
      const cache = await caches.open('daily-pwt-recursos')
      const cry = (await cache.keys()).find((request) => /\/audio\/cries-emerald\//.test(request.url))!.url
      await cache.put(cry, new Response('viejo', { headers: { 'x-daily-pwt-hash': '0000000000' } }))
    })
    await modes.click()
    await expect(page.getByRole('button', { name: /^Preparar Nuzlocke de Hoenn para jugar sin conexión \(\d+\sKB\)$/ })).toBeVisible({ timeout: 30_000 })
  })
})

// DEC-134 (Jose, 17/12/2026): la página va primero a la red. Servida desde el precaché, la primera apertura tras un despliegue corría la
// versión anterior y había que recargar varias veces para ver el reto del día correcto.
test.describe('Sin conexión: la página va primero a la red', () => {
  test('E2E-102 con red se carga el index.html publicado aunque el guardado sea otro; sin red, el guardado', async ({ page, context, browserName }) => {
    test.skip(browserName === 'webkit', 'Mismo motivo que E2E-94')
    test.setTimeout(120_000)
    const today = new TodayPage(page)
    await page.goto(QUERY)
    await today.challengeNumber.waitFor()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 60_000 }).toBe(true)
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.offlineReady), { timeout: 60_000 }).toBe('1')
    // Simula una versión anterior guardada: el index.html del precaché y el de la caché de páginas llevan una marca.
    await page.evaluate(async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        for (const request of await cache.keys()) {
          const path = new URL(request.url).pathname
          if (!/\/index\.html$/.test(path) && !(name === 'daily-pwt-paginas')) continue
          const html = (await (await cache.match(request))!.text()).replace('<head>', '<head><meta name="version-e2e" content="vieja">')
          await cache.put(request, new Response(html, { headers: { 'content-type': 'text/html' } }))
        }
      }
    })
    const marked = () => page.evaluate(() => document.querySelector('meta[name="version-e2e"]') !== null)

    await page.reload()
    await today.challengeNumber.waitFor()
    expect(await marked()).toBe(false)

    await context.setOffline(true)
    await page.evaluate(async () => { await caches.delete('daily-pwt-paginas') })
    await page.reload()
    await today.challengeNumber.waitFor()
    expect(await marked()).toBe(true)
  })
})
