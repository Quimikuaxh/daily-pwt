import { describe, expect, it, vi } from 'vitest'
import { checkPublishedVersion, shouldReloadFor } from './publishedVersion'
import { MemoryStorage } from '../test-utils/memoryStorage'

// UT-280 (Jose, 25/12/2026): antes de empezar, la versión publicada decide si se empieza o se recarga.
const respond = (body: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => body }) as unknown as Response)

describe('versión publicada (UT-280)', () => {
  it('misma versión: se empieza; otra: hay que recargar', async () => {
    expect(await checkPublishedVersion('abc', respond({ build: 'abc' }))).toEqual({ kind: 'same' })
    expect(await checkPublishedVersion('abc', respond({ build: 'xyz' }))).toEqual({ kind: 'newer', build: 'xyz' })
  })

  it('pide version.json sin caché y con un parámetro que evita copias intermedias', async () => {
    const fetcher = respond({ build: 'abc' })
    await checkPublishedVersion('abc', fetcher)
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/^version\.json\?t=\d+$/)
    expect(init.cache).toBe('no-store')
  })

  it('sin red, con error, respuesta rara o sin identificador propio: no se sabe y se empieza', async () => {
    expect(await checkPublishedVersion('abc', vi.fn(async () => { throw new TypeError('offline') }))).toEqual({ kind: 'unknown' })
    expect(await checkPublishedVersion('abc', respond({ build: 'xyz' }, false))).toEqual({ kind: 'unknown' })
    expect(await checkPublishedVersion('abc', respond({ nada: 1 }))).toEqual({ kind: 'unknown' })
    expect(await checkPublishedVersion('', respond({ build: 'xyz' }))).toEqual({ kind: 'unknown' })
  })

  it('si la red tarda más del límite, se empieza', async () => {
    vi.useFakeTimers()
    const slow = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('abort')))))
    const result = checkPublishedVersion('abc', slow as unknown as typeof fetch, 3000)
    await vi.advanceTimersByTimeAsync(3000)
    expect(await result).toEqual({ kind: 'unknown' })
    vi.useRealTimers()
  })

  it('recarga una sola vez por cada versión publicada', () => {
    const storage = new MemoryStorage()
    expect(shouldReloadFor('xyz', storage)).toBe(true)
    expect(shouldReloadFor('xyz', storage)).toBe(false)
    expect(shouldReloadFor('otra', storage)).toBe(true)
  })
})
