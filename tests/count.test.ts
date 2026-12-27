import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { calibrate, count, type Frame, type Point } from '../src/lib/count.ts'

/** A pretend person. `height` 0 is sitting, 1 is standing; `hands` puts the wrists on the knees. */
function frame(t: number, height: number, hands = false, hidden = false): Frame {
  if (hidden) return { t, p: null }
  const wobble = Math.sin(t / 37) * 0.004, hip = 0.7 - height * 0.17 + wobble, p: Point[] = Array.from({ length: 33 }, () => [0.5, 0.5, 0.9])
  for (const i of [11, 12]) p[i] = [0.5, hip - 0.25, 0.95]
  for (const i of [23, 24]) p[i] = [0.5, hip, 0.95]
  for (const i of [15, 16]) p[i] = [0.55, hands ? hip : hip - 0.2, 0.9]
  return { t, p }
}
const wave = (t: number, every: number) => (1 - Math.cos((t / every) * 2 * Math.PI)) / 2
const run = (f: (t: number) => Frame, ms = 30_000, fps = 25) => Array.from({ length: (ms / 1000) * fps }, (_, i) => f((i * 1000) / fps))
const c = calibrate(run(t => frame(t, t > 2000 && t < 4000 ? 1 : 0), 6000))!

test('a practice stand sets sitting and standing height; fidgeting does not', () => {
  assert.ok(c.stand > c.sit)
  assert.equal(calibrate(run(t => frame(t, wave(t, 1000) * 0.3), 6000)), null)
})
test('counts full stands at slow and fast pace, and at low frame rates', () => {
  for (const [every, n] of [[3000, 10], [2000, 15], [1000, 30]]) for (const fps of [12, 25, 60])
    assert.equal(count(run(t => frame(t, wave(t, every)), 30_000, fps), c, 0, 30_000).stands, n, `${every} ms at ${fps} fps`)
})
test('half-stands are not counted; arms down is noted but still counted', () => {
  const half = count(run(t => frame(t, wave(t, 3000) * 0.6)), c, 0, 30_000)
  assert.equal(half.stands, 0); assert.ok(half.attempts.length === 10 && half.attempts.every(a => !a.counted))
  const hands = count(run(t => frame(t, wave(t, 3000), true)), c, 0, 30_000)
  assert.equal(hands.stands, 10); assert.equal(hands.armsDown, true)
  assert.equal(count(run(t => frame(t, wave(t, 3000))), c, 0, 30_000).armsDown, false)
})
test('past halfway when time runs out counts; below halfway does not', () => {
  const at = (h: number) => count(run(t => frame(t, t < 29_000 ? 0 : ((t - 29_000) / 1000) * h)), c, 0, 30_000).stands
  assert.equal(at(0.7), 1); assert.equal(at(0.45), 0)
})
test('says it could not measure when the person is out of sight', () => {
  assert.equal(count(run(t => frame(t, wave(t, 3000), false, t > 10_000 && t < 12_000)), c, 0, 30_000).ok, false)
  assert.equal(count(run(t => frame(t, wave(t, 3000))), c, 0, 30_000).ok, true)
})
test('impossible poses are ignored instead of making or hiding a stand', () => {
  const upsideDown = (f: Frame): Frame => ({ t: f.t, p: f.p!.map(([x, y, v]) => [x, 1 - y, v] as Point) })
  const half = run(t => frame(t, wave(t, 3000) * 0.6)).map((f, i) => (i % 25 === 0 ? upsideDown(f) : f))
  const r = count(half, c, 0, 30_000)
  assert.equal(r.stands, 0); assert.equal(r.attempts.length, 10)
})
test('starting on your feet is not a stand', () => {
  assert.equal(count(run(t => frame(t, 1)), c, 0, 30_000).stands, 0)
})
// Real person, front view. The true counts were read from the hip-height traces, separately from the counter.
test('real recordings', () => {
  for (const { name, truth, calibration, from, to, frames } of JSON.parse(readFileSync('tests/fixtures/real.json', 'utf8'))) {
    const full: Frame[] = frames.map(([t, ...v]: number[]) => {
      const p: Point[] = Array.from({ length: 33 }, () => [0, 0, 0])
      ;[11, 12, 15, 16, 23, 24].forEach((j, i) => { p[j] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]] })
      return { t, p: v.length ? p : null }
    })
    assert.equal(count(full, calibration, from, to).stands, truth, name)
  }
})
