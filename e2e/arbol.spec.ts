import { test, expect } from '@playwright/test'

test('beta del Árbol: entrada y preparación del reto @smoke', async ({ page }) => {
  await page.goto('/?modo=arbol&date=2026-11-30')
  await expect(page.getByRole('heading', { name: /Daily Battle Tree/ })).toBeVisible()
  const official = page.getByRole('button', { name: /^Combate oficial/ })
  await expect(official).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Práctica' })).toBeDisabled()
  await page.getByRole('button', { name: /Ver movimientos y objetos del rival/ }).click()
  await expect(page.locator('#arbol-rival-details article')).toHaveCount(6)
  await page.getByRole('button', { name: /Sacar primero/ }).first().click()
  await expect(official).toBeEnabled()
  await expect(page.locator('.arbol-team-card img').first()).toBeVisible()
})
