import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chairMove, usual } from '../src/lib/chair.ts'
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
test('chair test: starts only from sitting, and counts stands from any side', () => {
  // A plain body turned by `side`; bend 1 is sitting, 0 is standing.
  const pose = (bend: number, side: number): Point[] => Array.from({ length: 33 }, (_, i) => {
    const a = (bend * Math.PI) / 2, out = 0.42 * Math.sin(a), w = i % 2 ? 0.1 : -0.1, spin = (x: number, y: number, z: number): Point => [x * Math.cos(side) - z * Math.sin(side), y, x * Math.sin(side) + z * Math.cos(side), 1]
    return i === 25 || i === 26 ? spin(w, 0.42 * Math.cos(a), -out) : i === 27 || i === 28 ? spin(w, 0.42 * Math.cos(a) + 0.4, -out) : spin(w, i < 23 ? -0.5 : 0, 0)
  })
  for (const side of [0, 0.8, Math.PI / 2]) {
    const sit = Array.from({ length: 50 }, (_, i) => ({ t: i * 40, p: pose(0.95, side) })), m = chairMove(sit)!
    const go = Array.from({ length: 750 }, (_, i) => ({ t: 2000 + i * 40, p: pose(0.95 * (0.5 + 0.5 * Math.cos((i * 40 * 2 * Math.PI) / 3000)), side) }))
    assert.equal(count([...sit, ...go], m).n, 10)
    // From the side the near leg hides the far one.
    const oneLeg = [...sit, ...go].map(f => ({ t: f.t, p: f.p.map((q, i) => (i === 26 ? [9, 9, 9, 0.3] : q) as Point) })), one = chairMove(oneLeg.slice(0, 50))!
    assert.deepEqual(one.use, ['leftThigh']); assert.equal(count(oneLeg, one).n, 10)
    // Leaning up a little without standing is not a stand.
    assert.equal(count([...sit, ...go.map(f => ({ t: f.t, p: pose(0.95 - 0.15 * (0.5 - 0.5 * Math.cos((f.t * 2 * Math.PI) / 3000)), side) }))], m).n, 0)
  }
  assert.equal(chairMove(get('squat').other.slice(0, 40)), null) // standing
  assert.ok(chairMove(get('knee straightening').other.slice(0, 40))) // a real person sitting
  assert.equal(usual({ sex: 'man', age: '60' }), 10); assert.equal(usual({ sex: 'woman', age: '71' }), 7); assert.equal(usual({ sex: 'man', age: 'under' }), 0)
})
