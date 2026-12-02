import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import fixed from '../src/generated/arbol/sprites3dFijos.json'
import animated from '../src/generated/arbol/sprites3d.json'

it('publica solo frontales fijos ausentes del lote animado, con índice, huellas y WebP estático', () => {
  const folder = 'public/sprites/arbol3d-fijo'
  const manifest = JSON.parse(readFileSync(`${folder}/manifest.json`, 'utf8'))
  const names = Object.keys(fixed)
  expect(names.length).toBeGreaterThan(380)
  expect(manifest.settings.quality).toBe(90)
  expect(names).toEqual(manifest.sprites.map((sprite: { name: string }) => sprite.name))
  expect(readdirSync(folder).sort()).toEqual(['manifest.json', ...names.map(name => `${name}.webp`)].sort())
  for (const id of ['vivillon', 'pheromosa', 'torkoal']) expect(names).not.toContain(`${id}-front`)
  for (const sprite of manifest.sprites) {
    expect(sprite.name).toMatch(/-front$/)
    expect(animated).not.toHaveProperty(sprite.name)
    expect(sprite.frames).toBe(1)
    expect(sprite.duration).toBe(0)
    const { width, height, spriteScale, anchor, bounds, framing } = sprite
    expect(fixed[sprite.name as keyof typeof fixed]).toEqual({ width, height, spriteScale, anchor, bounds, framing })
    expect(width).toBe(256)
    expect(height).toBe(256)
    expect(spriteScale).toBeGreaterThan(0)
    expect(bounds[2]).toBeGreaterThan(bounds[0])
    expect(bounds[3]).toBeGreaterThan(bounds[1])
    const content = readFileSync(`${folder}/${sprite.name}.webp`)
    expect(content.length).toBe(sprite.bytes)
    expect(createHash('sha256').update(content).digest('hex')).toBe(sprite.sha256)
    expect(sprite.origin.sha256).toMatch(/^[a-f0-9]{64}$/)
    expect(content.toString('ascii', 0, 4)).toBe('RIFF')
    expect(content.toString('ascii', 8, 12)).toBe('WEBP')
    for (let offset = 12; offset + 8 <= content.length;) {
      expect(content.toString('ascii', offset, offset + 4)).not.toBe('ANIM')
      const length = content.readUInt32LE(offset + 4)
      offset += 8 + length + length % 2
    }
  }
})
