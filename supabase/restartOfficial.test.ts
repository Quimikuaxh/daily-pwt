import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './testDb'

// DEC-129: volver a empezar el oficial de hoy cuando el equipo cambió con una versión nueva de la web.
let t: TestDb
beforeAll(async () => { t = await createTestDb() }, 60_000)
afterAll(async () => { await t?.db.close() })

const start = (user: { id: string }, seed = 'seed') =>
  t.call(user, `select pwt.start_official($1::date,1,'misty','misty-1','v1',$2,'heuristic',0,6,6)`, [t.today, seed])

describe('restart_official', () => {
  it('borra el oficial en curso de hoy y su estado, y deja empezarlo otra vez una sola vez', async () => {
    const user = await t.user()
    await t.call(user, 'select pwt.ensure_profile()')
    await start(user)
    await t.call(user, `select pwt.save_turn($1::date,'[{"type":"move","slot":0}]'::jsonb,1,6,5)`, [t.today])
    await t.call(user, 'select pwt.restart_official($1::date)', [t.today])
    expect(await t.admin(`select count(*)::int as n from pwt.day_results where user_id = $1`, [user.id])).toEqual([{ n: 0 }])
    expect(await t.admin(`select count(*)::int as n from pwt.battle_states where user_id = $1`, [user.id])).toEqual([{ n: 0 }])
    expect(await start(user, 'otra')).toMatchObject({ created: true, day: { status: 'inProgress' } })
    await expect(t.call(user, 'select pwt.restart_official($1::date)', [t.today])).rejects.toThrow('already_restarted')
    expect(await t.admin(`select status from pwt.day_results where user_id = $1`, [user.id])).toEqual([{ status: 'inProgress' }])
  })

  it('solo hoy, solo en curso y solo con sesión', async () => {
    const user = await t.user()
    await t.call(user, 'select pwt.ensure_profile()')
    await expect(t.call(user, 'select pwt.restart_official($1::date)', [t.today])).rejects.toThrow('not_in_progress')
    await expect(t.call(user, `select pwt.restart_official($1::date - 1)`, [t.today])).rejects.toThrow('wrong_date')
    await start(user)
    await t.call(user, `select pwt.void_official($1::date,'dataChanged')`, [t.today])
    await expect(t.call(user, 'select pwt.restart_official($1::date)', [t.today])).rejects.toThrow('not_in_progress')
    await expect(t.call(null, 'select pwt.restart_official($1::date)', [t.today])).rejects.toThrow()
  })

  it('la tabla no se expone', async () => {
    expect(await t.admin(`select * from information_schema.role_table_grants where table_schema = 'pwt'
      and table_name = 'official_restarts' and grantee in ('anon', 'authenticated', 'PUBLIC')`)).toEqual([])
  })
})
