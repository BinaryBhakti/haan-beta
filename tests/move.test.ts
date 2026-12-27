import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { count, learn, type Frame, type Point } from '../src/lib/move.ts'

const { ids, sets } = JSON.parse(readFileSync('tests/fixtures/physio.json', 'utf8')) as { ids: number[]; sets: { name: string; truth: number; lesson: number[][]; other: number[][] }[] }
const open = (rows: number[][]): Frame[] => rows.map(([t, ...v]) => {
  const p: Point[] = Array.from({ length: 33 }, () => [0, 0, 0, 0])
  ids.forEach((id, i) => { p[id] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2], 1] })
  return { t, p }
})
const all = sets.map(s => { const lesson = open(s.lesson); return { ...s, lesson, other: open(s.other), move: learn(lesson)! } })
const get = (name: string) => all.find(s => s.name === name)!
const change = (f: Frame[], g: (p: Point[], f: Frame) => Point[] | null) => f.map(x => ({ t: x.t, p: g(x.p!, x) }))

for (const s of all) test(`${s.name}: one person shows it, another person is counted`, () => {
  assert.equal(count(s.lesson, s.move).n, 3)
  const n = count(s.other, s.move).n
  assert.ok(Math.abs(n - s.truth) <= 1, `counted ${n}, really ${s.truth}`)
})
test('body size and distance do not matter', () => {
  const s = get('squat'), small = change(s.other, p => p.map(([x, y, z, v]) => [x * 0.6, y * 0.6, z * 0.6, v]))
  assert.equal(count(small, s.move).n, count(s.other, s.move).n)
})
test('a different exercise is not counted', () => {
  for (const [taught, done] of [['arm sideways', 'squat'], ['squat', 'arm sideways'], ['leg sideways', 'arm sideways'], ['march', 'knee straightening']])
    assert.ok(count(get(done).other, get(taught).move).n <= 1, `${done} counted as ${taught}`)
})
test('standing still teaches nothing and counts nothing', () => {
  const s = get('squat'), still = s.other.map(f => ({ t: f.t, p: s.other[0].p }))
  assert.equal(learn(still), null); assert.equal(count(still, s.move).n, 0)
})
test('says how much it saw, and does not count what it did not see', () => {
  const s = get('squat'), half = s.other[s.other.length >> 1].t, c = count(change(s.other, (p, f) => (f.t > half ? null : p)), s.move)
  assert.ok(c.seen < 0.6 && c.n < s.truth)
})
test('a body part that is not in the exercise may be out of the picture', () => {
  const s = get('arm sideways'), noFeet = change(s.other, p => p.map((q, i) => (i >= 25 ? [q[0], q[1], q[2], 0] : q) as Point))
  assert.ok(Math.abs(count(noFeet, s.move).n - s.truth) <= 1)
})
test('one wild frame does not make a repeat', () => {
  const s = get('squat'), still = s.other.map((f, i) => ({ t: f.t, p: i % 40 === 20 ? f.p!.map(([x, y, z, v]) => [x, -y, z, v] as Point) : s.other[0].p }))
  assert.equal(count(still, s.move).n, 0)
})
