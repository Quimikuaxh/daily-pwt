import { afterAll, beforeAll, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createTestDb, type TestDb } from './testDb'
import { dailyModeFor } from '../src/core/dailyMode'
import { addDays } from '../src/core/date'

let t: TestDb
beforeAll(async () => { t = await createTestDb() }, 60_000)
afterAll(async () => { await t?.db.close() })
// Rotación aleatoria (16/12/2026): el calendario precalculado de la migración tiene que dar lo mismo que dailyModeFor, día a día.
it('el calendario SQL coincide con dailyModeFor en cada día, de 2026 a 2046', async () => {
  const dates: string[] = []
  for (let date = '2026-11-30'; date < '2046-12-17'; date = addDays(date, 1)) dates.push(date)
  const rows = await t.admin<{ date: string; mode: string }>(`select d::text as date, pwt.daily_mode_for(d) as mode from unnest($1::date[]) d`, [dates])
  expect(rows.map((row) => row.mode)).toEqual(dates.map(dailyModeFor))
  await expect(t.call(null, 'select pwt.daily_mode_for($1::date)', ['2046-12-17'])).rejects.toThrow(/fuera del calendario/)
})
it('la migración es idempotente y un oficial Árbol conserva mega/Z, se valida y puntúa', async () => {
  await t.db.exec(readFileSync(new URL('./migrations/20261202000000_pwt_daily_rotation.sql', import.meta.url), 'utf8'))
  await t.db.exec(`create or replace function pwt.madrid_today() returns date language sql stable as $$ select date '2026-12-16' $$`)
  const user = await t.user()
  await t.call(user, 'select pwt.ensure_profile()')
  const started = await t.call(user, `select pwt.start_official('2026-12-16',54,'lulu','arbol','v1','seed','heuristic',0,6,6)`)
  expect(started).toMatchObject({ created: true, day: { mode: 'arbol', challengeNumber: 54 } })
  const decisions = JSON.stringify([{ type: 'move', slot: 0, mega: true }, { type: 'move', slot: 1, zmove: true }])
  await t.call(user, `select pwt.save_turn('2026-12-16',$1::jsonb,2,4,1)`, [decisions])
  const finished = await t.call(user, `select pwt.finish_official('2026-12-16','win','faint',3,4,'{true,true,false,false,false,false}'::boolean[],6,$1::jsonb)`, [decisions])
  expect(finished).toEqual({ validated: true })
  expect((await t.admin<{ day: unknown }>(`select pwt.day_json($1::uuid,'2026-12-16') as day`, [user.id]))[0].day).toMatchObject({ mode: 'arbol', status: 'won', validated: true })
  expect((await t.admin<{ score: number }>(`select pwt.day_score('won',4) as score`))[0].score).toBeGreaterThan(0)
  await t.admin(`insert into pwt.day_results(user_id,date,challenge_number,trainer_id,variant_id,data_version,status,started_at,survivors,validated)
    values ($1,'2026-12-15',53,'misty','misty-1','v1','won',now(),4,true)`, [user.id])
  expect(await t.admin(`select streak from pwt.current_streaks() where user_id=$1`, [user.id])).toEqual([{ streak: 2 }])
  expect((await t.admin<{ modes: string[] }>(`select array_agg(mode order by date) as modes from pwt.day_results where user_id=$1`, [user.id]))[0].modes).toEqual(['pwt','arbol'])
})
