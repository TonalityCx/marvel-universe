import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const sql = await readFile(new URL('../supabase/migrations/202612170001_archive.sql',import.meta.url),'utf8')
const owner = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'
const db = new PGlite()
await db.exec(`
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
  'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
  grant usage on schema auth to anon, authenticated;
`)
await db.query('insert into auth.users values ($1),($2)',[owner,other])
await db.exec(sql)

async function user(id) {
  await db.exec('reset role; set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])
}
async function apply(account, base, entry, id = crypto.randomUUID()) {
  const result = await db.query('select public.archive_apply($1) as result',[JSON.stringify({ account, base, entry, id })])
  return result.rows[0].result
}
async function snapshot(account) {
  const result = await db.query('select public.archive_snapshot($1) as results',[account])
  return result.rows[0].results
}

await test('Postgres migration, all record types, idempotence, conflict and seven ownership policies', async () => {
  await user(owner)
  const watch = { kind:'watch', key:'movie-1726', value:true }
  const opId = crypto.randomUUID()
  const first = await apply(owner,0,watch,opId)
  assert.equal(first.entry.version,1)
  assert.equal(first.entry.count,1)
  assert.deepEqual(await apply(owner,0,watch,opId),first)
  assert.equal((await apply(owner,1,{ ...watch,value:false })).entry.version,2)
  assert.equal((await apply(owner,1,watch)).accepted,false)
  assert.equal((await snapshot(owner))[0].value,false)
  assert.equal((await apply(owner,2,watch)).entry.count,2)
  for (const entry of [
    { kind:'episode',key:'tv-84958:s1:e2',value:true },
    { kind:'favorite',key:'tv-84958',value:true },
    { kind:'rating',key:'movie-1726',value:4 },
    { kind:'settings',key:'preferences',value:{spoiler_mode:false,theme:'dim'} },
  ]) assert.equal((await apply(owner,0,entry)).entry.version,1)
  await db.query('insert into public.profiles(user_id,display_name) values($1,$2)',[owner,'Owner'])
  assert.equal((await snapshot(owner)).length,5)

  await user(other)
  assert.deepEqual(await snapshot(owner),[])
  await assert.rejects(() => apply(owner,0,watch),{code:'42501'})
  for (const table of ['profiles','watch_records','episode_progress','favorites','ratings','user_settings','archive_operations']) {
    assert.equal((await db.query('select * from public.'+table)).rows.length,0)
    assert.equal((await db.query('update public.'+table+' set user_id=user_id returning *')).rows.length,0)
    assert.equal((await db.query('delete from public.'+table+' returning *')).rows.length,0)
  }
  await assert.rejects(() => db.query('insert into public.watch_records(user_id,movie_id,watched) values($1,$2,true)',[owner,'movie-1724']),{code:'42501'})
  assert.equal((await apply(other,0,watch)).accepted,true)
  await user(owner)
  assert.equal((await snapshot(owner)).find(row => row.kind === 'watch').version,3)
  await db.exec('reset role; set role anon')
  await assert.rejects(() => snapshot(owner),{code:'42501'})
})
await db.close()
