// Runs against the local Amplify stack (or a deployed one) through the public Data API, as a signed-out visitor.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { connect, newToken, parentToken, type Plan, type Result } from '../src/lib/api.ts'

const url = process.env.AMPLIFY_BACKEND_URL ?? (existsSync('amplify.local.json') ? JSON.parse(readFileSync('amplify.local.json', 'utf8')).local.endpoint : '')
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? 'hpk_v1.local'
const api = connect(url, key)
const plan: Plan = { name: 'Test parent', from: 'Test', note: '', times: 1, items: [{ name: 'Squat', target: 10, figure: [], move: { rest: [0], top: [1], use: ['back'], main: 'back', ms: 1000 } }] }
const result: Result = { name: 'Squat', n: 8, target: 10, day: '2026-12-28', stop: 'done', heights: [1, 0.9], seen: 1 }
const now = (minutes = 0) => new Date(Date.now() + minutes * 60_000).toISOString()
async function make() { const family = newToken(); await api.createPlan(family, plan); return { family, parent: await parentToken(family) } }

test('a parent does the exercise and the family sees it once, with its replay', async () => {
  const { family, parent } = await make(), id = crypto.randomUUID()
  assert.equal((await api.getPlan(parent)).items[0].target, 10)
  for (let i = 0; i < 2; i++) await api.saveSession(parent, id, now(), result, [[1, 2, 3]])
  const f = await api.getFamily(family)
  assert.equal(f.sessions.length, 1); assert.deepEqual(f.sessions[0].body, result); assert.equal(f.sessions[0].replay, true)
  assert.deepEqual(await api.getReplay(family, id), [[1, 2, 3]])
  await api.deletePlan(family)
})
test('the parent link cannot read history or change the plan, and the family link cannot add to the history', async () => {
  const { family, parent } = await make(), id = crypto.randomUUID()
  await api.saveSession(parent, id, now(), result, [[1]])
  await assert.rejects(api.getFamily(parent), /not_found/)
  await assert.rejects(api.getReplay(parent, id), /not_found/)
  await assert.rejects(api.updatePlan(parent, plan), /not_found/)
  await assert.rejects(api.deletePlan(parent), /not_found/)
  await assert.rejects(api.saveSession(family, crypto.randomUUID(), now(), result, null), /not_found/)
  await assert.rejects(api.clearSessions(family), /not_found/)
  await api.deletePlan(family)
})
test('one family cannot reach another family\'s replay', async () => {
  const a = await make(), b = await make(), id = crypto.randomUUID()
  await api.saveSession(a.parent, id, now(), result, [[7]])
  assert.equal(await api.getReplay(b.family, id), null)
  await api.saveSession(b.parent, id, now(), { ...result, n: 1 }, null) // re-using someone's id changes nothing
  assert.equal((await api.getFamily(a.family)).sessions[0].body.n, 8)
  await api.deletePlan(a.family); await api.deletePlan(b.family)
})
test('the family can change the plan; the parent can take back the history; deleting removes everything', async () => {
  const { family, parent } = await make()
  await api.updatePlan(family, { ...plan, note: 'Slowly' })
  assert.equal((await api.getPlan(parent)).note, 'Slowly')
  await api.saveSession(parent, crypto.randomUUID(), now(), result, null)
  await api.clearSessions(parent)
  assert.equal((await api.getFamily(family)).sessions.length, 0)
  await api.deletePlan(family)
  await assert.rejects(api.getPlan(parent), /not_found/); await assert.rejects(api.getFamily(family), /not_found/)
})
test('bad input is refused', async () => {
  const { family, parent } = await make(), id = crypto.randomUUID()
  await assert.rejects(api.createPlan('short', plan), /invalid_token/)
  await assert.rejects(api.createPlan(newToken(), { ...plan, items: [] }), /invalid_plan/)
  await assert.rejects(api.createPlan(newToken(), { ...plan, voice: 'x'.repeat(400_001) }), /invalid_plan/)
  await assert.rejects(api.saveSession(parent, id, now(60), result, null), /invalid_time/)
  await assert.rejects(api.saveSession(parent, id, now(-60 * 24 * 20), result, null), /invalid_time/)
  await assert.rejects(api.saveSession(parent, id, now(), { ...result, stop: 'x' as 'done' }, null), /invalid_session/)
  await assert.rejects(api.saveSession(parent, id, now(), { ...result, day: 'today' }, null), /invalid_session/)
  await assert.rejects(api.saveSession(parent, id, now(), result, [Array(50_000).fill(1)]), /invalid_session/)
  await api.deletePlan(family)
})
test('tables are never reachable', async () => {
  for (const headers of [{ apikey: key }, { apikey: key, 'accept-profile': 'private' }]) for (const t of ['plans', 'sessions'])
    assert.ok(!(await fetch(`${url}/rest/${t}?select=*`, { headers: headers as Record<string, string> })).ok)
})
test('the daily limit counts what arrives, whatever date the phone claims', async () => {
  const { family, parent } = await make(), send = (i: number) => api.saveSession(parent, crypto.randomUUID(), now(-60 * 24 * (1 + (i % 12))), result, null)
  for (let i = 0; i < 60; i += 20) await Promise.all(Array.from({ length: 20 }, (_, j) => send(i + j)))
  await assert.rejects(send(1), /limit_reached/)
  await api.deletePlan(family)
})
