import { describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildOfflinePacks, fileHash } from './offline-packs.mjs'
import { contentHash } from '../../src/offline/hash'

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'offline-packs-'))
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(root, path, '..'), { recursive: true })
    writeFileSync(join(root, path), body)
  }
  return root
}

// UT-266 · DEC-123: manifiesto de «Preparar sin conexión» con la huella de cada fichero.
describe('UT-266 manifiesto sin conexión', () => {
  it('huella y bytes de cada sprite y audio (sin efectos), y grupos por carpeta y filtro', () => {
    const root = fixture({
      'sprites/pokemon/front/pikachu.gif': 'aaa',
      'sprites/trainers/brock.gif': 'bb',
      'sprites/trainers/arbol/rojo.png': 'cccc',
      'audio/music/gym-kanto.m4a': 'dddd',
      'audio/music/emerald-gym.m4a': 'eeeee',
      'audio/sfx/faint.m4a': 'ff',
    })
    const { files, groups, packs } = buildOfflinePacks(root)
    expect(Object.keys(files).sort()).toEqual(['audio/music/emerald-gym.m4a', 'audio/music/gym-kanto.m4a', 'sprites/pokemon/front/pikachu.gif', 'sprites/trainers/arbol/rojo.png', 'sprites/trainers/brock.gif'])
    expect(files['sprites/trainers/brock.gif']).toEqual([expect.stringMatching(/^[0-9a-f]{10}$/), 2])
    expect(files['audio/music/emerald-gym.m4a'][1]).toBe(5)
    expect(groups['pwt-trainers']).toEqual({ dir: 'sprites/trainers', pattern: '^(?!arbol/)' })
    expect(packs.tower).toContain('pwt-music')
  })

  it('cambiar el contenido cambia la huella', () => {
    expect(fileHash(Buffer.from('a'))).not.toBe(fileHash(Buffer.from('b')))
  })

  it('la huella del build y la del navegador coinciden', async () => {
    const bytes = new TextEncoder().encode('sprite de prueba')
    expect(await contentHash(bytes.buffer)).toBe(fileHash(bytes))
  })
})
