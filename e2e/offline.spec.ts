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
    await expect(page.getByRole('img', { name: 'Torre Batalla: listo para jugar sin conexión' })).toBeVisible({ timeout: 150_000 })

    await context.setOffline(true)
    // Un sprite y una pista que el reto de hoy no usa, servidos desde la caché.
    const statuses = await page.evaluate(() => Promise.all(['sprites/pokemon/front/pikachu.gif', 'audio/music/gym-sinnoh.m4a'].map((path) => fetch(path).then((response) => response.status, () => 0))))
    expect(statuses).toEqual([200, 200])
  })
})
