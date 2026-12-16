import { test, expect } from '@playwright/test'

test('beta del Árbol: entrada y preparación del reto @smoke', async ({ page }) => {
  await page.goto('/?modo=arbol&date=2026-11-30')
  await expect(page.getByRole('heading', { name: /Daily Battle Tree/ })).toBeVisible()
  const official = page.getByRole('button', { name: /^Combate oficial/ })
  await expect(official).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Práctica' })).toBeDisabled()
  await page.getByRole('button', { name: /Ver movimientos y objetos del rival/ }).click()
  await expect(page.locator('.arbol-rival-details article')).toHaveCount(6)
  await page.getByRole('button', { name: /Sacar primero/ }).first().click()
  await expect(official).toBeEnabled()
  await expect(page.locator('.arbol-team-card img').first()).toBeVisible()
})


test('beta del Árbol: sin acceso vuelve a Hoy y no ofrece entrada @smoke', async ({ page }) => {
  await page.goto('/?modo=arbol&betaAccess=denied&date=2026-11-30')
  await expect(page.getByRole('button', { name: /Modos de juego/i })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Daily Battle Tree/ })).toHaveCount(0)
  await page.getByRole('button', { name: /Modos de juego/i }).click()
  await expect(page.getByRole('button', { name: /Nuzlocke.*Hoenn/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Daily Battle Tree/ })).toHaveCount(0)
})

// E2E-99 (Jose, 11/12/2026): en la rotación, el Árbol tiene las mismas funciones que el PWT: barra fija de combate, pie, sin historial abajo,
// y Resultado con estadísticas, Copiar y repetición.
test('E2E-99 día del Árbol: Hoy y Resultado con las piezas del PWT @smoke', async ({ page }) => {
  await page.goto('/?date=2026-12-16')
  const header = page.getByRole('banner')
  await expect(header).toHaveAttribute('data-theme', 'arbol')
  await expect(header.getByRole('heading', { name: /Daily Battle Tree$/ })).toBeVisible()
  await expect(page.locator('.fight-bar')).toHaveCSS('position', 'sticky')
  await expect(page.locator('.today-footer')).toBeVisible()
  await expect(page.getByText(/Historial del Árbol/)).toHaveCount(0)
  await page.getByRole('button', { name: /Sacar primero/ }).first().click()
  await page.getByRole('button', { name: /^Combate oficial/ }).click()
  await page.getByRole('button', { name: /rendirse/i }).first().click({ timeout: 30_000 })
  await page.getByRole('button', { name: /Sí, rendirme/ }).click()
  await expect(page.getByRole('img', { name: 'Derrota' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Jugados')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copiar' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver repetición' })).toBeVisible()
  await page.getByRole('button', { name: 'Volver a Hoy' }).click()
  await expect(page.getByTestId('official-status')).toHaveText(/Derrota/i)
})

// E2E-100 (Jose, 15/12/2026): en la repetición del Árbol, la pantalla de abajo estaba pegada a la izquierda de la de arriba.
test('E2E-100 repetición del Árbol: la pantalla de abajo va centrada bajo la de arriba', async ({ page }) => {
  await page.goto('/?date=2026-12-16')
  await page.getByRole('button', { name: /Sacar primero/ }).first().click()
  await page.getByRole('button', { name: /^Combate oficial/ }).click()
  await page.getByRole('button', { name: /rendirse/i }).first().click({ timeout: 30_000 })
  await page.getByRole('button', { name: /Sí, rendirme/ }).click()
  await page.getByRole('button', { name: 'Ver repetición' }).click({ timeout: 30_000 })
  const center = async (selector: string) => {
    const box = (await page.locator(selector).boundingBox())!
    return box.x + box.width / 2
  }
  await expect(page.locator('.bt-replay')).toBeVisible()
  expect(Math.abs(await center('.bt-underlay > .bt-replay') - await center('.usum-top'))).toBeLessThanOrEqual(1)
})

// E2E-101 (Jose, 16/12/2026): con las animaciones de Windows desactivadas (reducir movimiento) y «Siempre» (por defecto), la intro y la bola
// del Árbol se veían cortadas porque usum.css usaba @media (prefers-reduced-motion) sin mirar Ajustes.
test.describe('Árbol con movimiento reducido en el sistema', () => {
  test.use({ reducedMotion: 'reduce' })

  test('E2E-101 con Animaciones «Siempre» se ven el iris de la intro y la bola enteros', async ({ page }) => {
    await page.goto('/?date=2026-12-16')
    await page.getByRole('button', { name: /Sacar primero/ }).first().click()
    await page.getByRole('button', { name: /^Combate oficial/ }).click()
    const display = (selector: string) => page.locator(selector).first().evaluate((element) => getComputedStyle(element).display)
    await page.locator('.usum-poke-iris').first().waitFor({ state: 'attached', timeout: 30_000 })
    expect(await display('.usum-poke-iris')).not.toBe('none')
    await page.locator('.usum-send-ball').first().waitFor({ state: 'attached', timeout: 30_000 })
    expect(await display('.usum-send-ball')).not.toBe('none')
    expect(await page.locator('.usum-send-ball').first().evaluate((element) => getComputedStyle(element).animationName)).not.toBe('none')
  })
})
