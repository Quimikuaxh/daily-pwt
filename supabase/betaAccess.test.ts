import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './testDb'

let t: TestDb
const migration = readFileSync(new URL('./migrations/20261130000000_pwt_beta_acceso.sql', import.meta.url), 'utf8')
beforeAll(async () => { t = await createTestDb() }, 60_000)
afterAll(async () => { await t?.db.close() })

describe('acceso beta por cuenta', () => {
  it('solo lee modos propios y permite retirar la concesión administrativamente', async () => {
    const first = await t.user()
    const second = await t.user()
    await t.admin("insert into pwt.pwt_beta_access (user_id, mode, note) values ($1, 'arbol', 'pruebas')", [first.id])
    expect(await t.as(first, 'select mode from pwt.pwt_beta_access')).toEqual([{ mode: 'arbol' }])
    expect(await t.as(second, 'select mode from pwt.pwt_beta_access')).toEqual([])
    await expect(t.as(null, 'select mode from pwt.pwt_beta_access')).rejects.toThrow('permission denied')
    await expect(t.as(first, 'select note from pwt.pwt_beta_access')).rejects.toThrow('permission denied')
    await t.admin('delete from pwt.pwt_beta_access where user_id = $1', [first.id])
    expect(await t.as(first, 'select mode from pwt.pwt_beta_access')).toEqual([])
  })

  it('el cliente no concede, modifica ni borra permisos', async () => {
    const who = await t.user()
    await expect(t.as(who, "insert into pwt.pwt_beta_access (user_id, mode) values ($1, 'arbol')", [who.id])).rejects.toThrow('permission denied')
    await t.admin("insert into pwt.pwt_beta_access (user_id, mode) values ($1, 'arbol')", [who.id])
    await expect(t.as(who, "update pwt.pwt_beta_access set mode = 'arbol'")).rejects.toThrow('permission denied')
    await expect(t.as(who, 'delete from pwt.pwt_beta_access')).rejects.toThrow('permission denied')
  })

  it('valida modos, propietario y unicidad; reaplicar conserva concesiones y RLS', async () => {
    const who = await t.user()
    await expect(t.admin("insert into pwt.pwt_beta_access (user_id, mode) values ($1, 'otro')", [who.id])).rejects.toThrow('check constraint')
    await expect(t.admin("insert into pwt.pwt_beta_access (user_id, mode) values ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'arbol')")).rejects.toThrow('foreign key')
    await t.admin("insert into pwt.pwt_beta_access (user_id, mode) values ($1, 'arbol')", [who.id])
    await expect(t.admin("insert into pwt.pwt_beta_access (user_id, mode) values ($1, 'arbol')", [who.id])).rejects.toThrow('unique constraint')
    await t.db.exec(migration)
    expect(await t.as(who, 'select mode from pwt.pwt_beta_access')).toEqual([{ mode: 'arbol' }])
    expect(await t.admin("select relrowsecurity from pg_class where oid = 'pwt.pwt_beta_access'::regclass")).toEqual([{ relrowsecurity: true }])
    await t.admin('delete from auth.users where id = $1', [who.id])
    expect(await t.as(who, 'select mode from pwt.pwt_beta_access')).toEqual([])
  })
})
