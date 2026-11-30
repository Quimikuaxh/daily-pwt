import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Account } from './account'
import { supabaseApi } from './supabaseCloud'
import { fakeApi, fakeCloud, networkError } from '../test-utils/cloud'
import { LocalStorageStore } from '../storage/localStorageStore'
import { MemoryStorage } from '../test-utils/memoryStorage'

const session = { userId: 'beta', anonymous: false }
function accountFor(cloud: ReturnType<typeof fakeCloud> | null) {
  const storage = new MemoryStorage()
  return new Account(Promise.resolve(cloud), storage, new LocalStorageStore(storage))
}

describe('consulta diferida de acceso beta', () => {
  it.each([['arbol'], []])('carga los modos de una cuenta registrada: %j', async (...modes) => {
    const api = fakeApi({ getBetaModes: async () => modes })
    const account = accountFor(fakeCloud(session, api))
    await account.start()
    await vi.waitFor(() => expect(account.getState()).toMatchObject({ status: 'signedIn', betaModes: modes }))
    await account.refreshSummary()
    expect(api.getBetaModes).toHaveBeenCalledTimes(1)
  })

  it('sin sesión registrada o sin nube no consulta accesos', async () => {
    const api = fakeApi()
    await accountFor(fakeCloud(null, api)).start()
    await accountFor(null).start()
    expect(api.getBetaModes).not.toHaveBeenCalled()
  })

  it('el error de red cierra la beta y conserva la cuenta', async () => {
    const account = accountFor(fakeCloud(session, fakeApi({ getBetaModes: async () => { throw networkError() } })))
    await account.start()
    await vi.waitFor(() => expect(account.getState()).toMatchObject({ status: 'signedIn', betaModes: [] }))
  })

  it('una consulta pendiente no retrasa la cuenta ni restaura acceso tras salir', async () => {
    let grant!: (modes: string[]) => void
    const api = fakeApi({ getBetaModes: () => new Promise((resolve) => { grant = resolve }) })
    const account = accountFor(fakeCloud(session, api))
    await account.start()
    expect(account.getState()).toMatchObject({ status: 'signedIn' })
    await account.signOut()
    grant(['arbol'])
    await Promise.resolve()
    expect(account.getState()).toMatchObject({ status: 'guest' })
    expect(account.getState()).not.toHaveProperty('betaModes')
  })

  it('el transporte solo pide los modos y propaga fallos de PostgREST', async () => {
    const select = vi.fn().mockResolvedValueOnce({ data: [{ mode: 'arbol' }] })
      .mockResolvedValueOnce({ error: { code: '42501' } })
    const from = vi.fn(() => ({ select }))
    const api = supabaseApi({ from } as unknown as SupabaseClient, 'http://unused')
    expect(await api.getBetaModes()).toEqual(['arbol'])
    expect(from).toHaveBeenCalledWith('pwt_beta_access')
    expect(select).toHaveBeenCalledWith('mode')
    await expect(api.getBetaModes()).rejects.toThrow('42501')
  })
})
