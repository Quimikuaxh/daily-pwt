import { beforeEach, describe, expect, it, vi } from 'vitest'
import { expectedHash, packFiles, urlsBytes, type OfflineManifest } from './manifest'
import { es } from '../i18n/es'

const manifest: OfflineManifest = {
  files: {
    'sprites/pokemon/front/pikachu.gif': ['aaaaaaaaaa', 3000],
    'sprites/trainers/brock.gif': ['bbbbbbbbbb', 2000],
    'sprites/trainers/arbol/rojo.png': ['cccccccccc', 9000],
    'audio/music/gym-kanto.m4a': ['dddddddddd', 5_000_000],
  },
  groups: { a: { dir: 'sprites/pokemon', pattern: '' }, b: { dir: 'sprites/trainers', pattern: '^(?!arbol/)' }, c: { dir: 'audio/music', pattern: '^gym-' } },
  packs: { tower: ['a', 'b', 'c'] },
}

beforeEach(() => { vi.stubGlobal('document', { baseURI: 'https://example.test/' }) })

// UT-268 · DEC-123: lo que pesa un paquete y lo que falta por descargar salen de los bytes de cada fichero del manifiesto.
describe('UT-268 bytes del paquete de un modo', () => {
  it('el paquete suma sus ficheros (con su filtro) y cada URL tiene su huella', () => {
    const { urls, bytes } = packFiles(manifest, 'tower')
    expect(urls).toHaveLength(3)
    expect(bytes).toBe(5_005_000)
    expect(expectedHash(manifest, 'https://example.test/sprites/trainers/brock.gif')).toBe('bbbbbbbbbb')
    expect(expectedHash(manifest, 'https://example.test/sprites/otro.gif')).toBeUndefined()
  })

  it('lo que falta pesa solo sus ficheros y se enseña en KB si no llega a 1 MB', () => {
    const missing = ['https://example.test/sprites/pokemon/front/pikachu.gif', 'https://example.test/sprites/trainers/brock.gif']
    expect(urlsBytes(manifest, missing)).toBe(5000)
    expect(es.offline.size(5000)).toBe('5 KB')
    expect(es.offline.size(5_000_000)).toBe('5 MB')
  })
})
