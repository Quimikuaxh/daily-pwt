import { readdirSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { preloadUsumImages, USUM_UI_IMAGES } from './preloadUsumAssets'
import { BATTLE_UI_IMAGES } from '../preloadAssets'

describe('precarga exclusiva de USUM', () => {
  it('cubre cada PNG y WebP publicado sin pedir sprites 3D ni añadirlos al inventario PWT', () => {
    const files = readdirSync('public/ui/usum', { recursive: true }).filter(file => /\.(png|webp)$/.test(String(file)))
    expect(USUM_UI_IMAGES.map(url => url.split('/ui/usum/')[1]).sort()).toEqual(files.sort())
    expect(USUM_UI_IMAGES.every(url => url.includes('/ui/usum/'))).toBe(true)
    expect(BATTLE_UI_IMAGES.some(url => url.includes('/usum/'))).toBe(false)
  })

  it('pide todos los menús y espera a decode() antes de darlos por listos', async () => {
    vi.useFakeTimers()
    try {
      const finish: (() => void)[] = [], requested: string[] = []
      const decode = vi.fn(() => new Promise<void>(resolve => finish.push(resolve)))
      let ready = false
      const waiting = preloadUsumImages(() => ({ set src(url: string) { requested.push(url) }, decode }))
        .then(() => { ready = true })
      expect(requested.sort()).toEqual([...USUM_UI_IMAGES].sort())
      expect(decode).toHaveBeenCalledTimes(USUM_UI_IMAGES.length)
      await Promise.resolve()
      expect(ready).toBe(false)
      finish.forEach(resolve => resolve())
      await waiting
      expect(ready).toBe(true)
    } finally { vi.useRealTimers() }
  })
})
