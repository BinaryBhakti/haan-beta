// Learns an exercise from one short demonstration, then counts it on anybody. No camera code here, so recordings can test it.
/** x to the right, y down, z away from the camera, in metres from the hips; then how clearly the tracker sees the point. */
export type Point = [x: number, y: number, z: number, visible: number]
/** One moment: milliseconds since recording began, and the 33 MediaPipe body points. */
export type Frame = { t: number; p: Point[] | null }
/** Bones as pairs of body points; an array is the middle of those points. */
const BONES = {
  back: [[23, 24], [11, 12]], neck: [[11, 12], [0]],
  leftUpperArm: [[11], [13]], rightUpperArm: [[12], [14]], leftForearm: [[13], [15]], rightForearm: [[14], [16]],
  leftThigh: [[23], [25]], rightThigh: [[24], [26]], leftShin: [[25], [27]], rightShin: [[26], [28]],
  leftFoot: [[27], [31]], rightFoot: [[28], [32]],
} as const
export type Bone = keyof typeof BONES
export const bones = Object.keys(BONES) as Bone[]
/** What a move is: the pose it starts from, the furthest pose, and the bones that were seen clearly. */
export type Move = { rest: number[]; top: number[]; use: Bone[]; main: Bone; ms: number }

const VISIBLE = 0.5
export const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]
const quantile = (a: number[], q: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0)
const sub = (a: number[], b: number[]) => a.map((x, i) => x - b[i])
const middle = (rows: number[][]) => rows[0].map((_, i) => median(rows.map(r => r[i])))

/** The direction of each bone, so body size and distance from the camera do not matter. Null if a needed bone is hidden. */
function shape(p: Point[], use: readonly Bone[], still?: Move): number[] | null {
  const out: number[] = []
  for (const [i, b] of use.entries()) {
    const [from, to] = BONES[b].map(ids => {
      const pts = (ids as readonly number[]).map(i => p[i])
      return pts.some(q => !q || q[3] < VISIBLE) ? null : [0, 1, 2].map(k => pts.reduce((s, q) => s + q[k], 0) / pts.length)
    })
    if (!from || !to) {
      // A bone that is not part of the exercise may be out of the picture.
      if (!still || travel(still, i) > 0.2) return null
      out.push(...still.rest.slice(i * 3, i * 3 + 3)); continue
    }
    const d = sub(to, from), n = Math.hypot(...d) || 1, w = /Foot/.test(b) ? FOOT : 1
    out.push(...d.map(v => (w * v) / n))
  }
  return out
}
const travel = (m: Pick<Move, 'rest' | 'top'>, i: number) => Math.hypot(...sub(m.top, m.rest).slice(i * 3, i * 3 + 3))
/** A foot is so short that tracker jitter looks like a big swing, so it counts for less. */
const FOOT = 0.4

/** One bad frame must not make or break a repeat: the middle value over a sixth of a second, at any camera speed. */
const SMOOTH = 170
const smooth = (rows: { t: number; x: number[] }[]) => rows.map(({ t }) => middle(rows.filter(r => Math.abs(r.t - t) <= SMOOTH / 2).map(r => r.x)))
/** Times when a 0-to-1 signal went up past `up` and came back below `down`. */
function hills(s: number[], down: number, up: number) {
  const out: { from: number; peak: number; to: number }[] = []
  let peak = -1, from = 0
  s.forEach((v, i) => {
    if (v < down) { if (peak >= 0) out.push({ from, peak, to: i }); peak = -1; from = i }
    else if (v > up && (peak < 0 || v > s[peak])) peak = i
  })
  if (peak >= 0) out.push({ from, peak, to: s.length - 1 })
  return out
}

/** Finds the movement that was repeated `times` times. Null when nothing was clearly repeated. */
export function learn(frames: Frame[], times = 3): Move | null {
  const seen = frames.filter(f => f.p)
  if (seen.length < 20) return null
  const visible = bones.filter(b => seen.filter(f => shape(f.p!, [b])).length > 0.9 * seen.length)
  // Arms swing in everyone's own way while the legs work, so when the legs do the exercise only they are followed.
  // The other way round, legs that stood still in the lesson must stay still, so those bones are kept.
  const byLegs = repeated(seen, visible.filter(b => LEG.test(b)), times), byAll = repeated(seen, visible, times)
  if (!byLegs || !byAll) return (byLegs ?? byAll)?.move ?? null
  return byLegs.size > 0.35 && byLegs.size > 0.35 * byAll.size ? byLegs.move : byAll.move
}
const LEG = /Thigh|Shin|Foot/
function repeated(seen: Frame[], use: Bone[], times: number): { move: Move; size: number } | null {
  const clear = seen.flatMap(f => { const x = shape(f.p!, use); return x ? [{ t: f.t, x }] : [] })
  if (!use.length || clear.length < 20) return null
  const X = smooth(clear), mean = X[0].map((_, i) => X.reduce((s, r) => s + r[i], 0) / X.length)
  let C = X.map(r => sub(r, mean)), best: { move: Move; score: number; size: number } | null = null
  // The three strongest directions of movement. The strongest may be walking into place, so each is tried.
  for (let k = 0; k < 3; k++) {
    let v = C.reduce((a, r) => (dot(r, r) > dot(a, a) ? r : a))
    for (let i = 0; i < 30; i++) {
      const w = v.map(() => 0)
      for (const r of C) { const a = dot(r, v); r.forEach((x, j) => { w[j] += a * x }) }
      const n = Math.hypot(...w); if (n < 1e-9) return best
      v = w.map(x => x / n)
    }
    const raw = C.map(r => dot(r, v)), lo = quantile(raw, 0.03), hi = quantile(raw, 0.97)
    for (const flip of [false, true]) {
      const s = raw.map(x => (flip ? (hi - x) : (x - lo)) / (hi - lo)), h = hills(s, 0.35, 0.65)
      if (h.length < 2) continue
      const top = middle(h.map(a => X[a.peak]))
      const valleys = h.slice(1).map((a, i) => { let m = h[i].peak; for (let j = m; j < a.peak; j++) if (s[j] < s[m]) m = j; return X[m] })
      const rest = middle(valleys), size = Math.hypot(...sub(top, rest))
      if (size < 0.25) continue // about 15 degrees in one bone: less is swaying, not an exercise
      const each = h.map(a => dot(sub(X[a.peak], rest), sub(top, rest)) / size ** 2)
      const uneven = Math.max(...each) - Math.min(...each)
      const far = (b: Bone) => travel({ rest, top }, use.indexOf(b))
      const move: Move = { rest, top, use, main: use.reduce((a, b) => (far(b) > far(a) ? b : a)), ms: median(h.map(a => clear[a.to].t - clear[a.from].t)) }
      // The real test of a lesson: does the counter, using it, see the repeats that were shown?
      const score = size - uneven - Math.abs(count(seen, move).n - times) - (s[0] > 0.5 ? 0.3 : 0)
      if (!best || score > best.score) best = { score, size, move }
    }
    C = C.map(r => { const a = dot(r, v); return r.map((x, i) => x - a * v[i]) })
  }
  return best
}

/** `rise`: least movement that counts, as a share of the taught one. `usual`: and as a share of what this person usually does. */
export const LIMITS = { rise: 0.4, usual: 0.55, alike: 0.75, minMs: 400 }
export type Rep = { t: number; height: number; counted: boolean; why?: 'small' | 'different' }
/**
 * Counts live: feed it each moment. A repeat is a rise and a fall measured from the person's own start pose,
 * because nobody stands, sits or reaches exactly like the teacher. `height` 1 means as far as was taught.
 */
export function counter(m: Move, o = LIMITS) {
  const way = sub(m.top, m.rest), len = Math.hypot(...way), recent: { t: number; x: number[] }[] = [], reps: Rep[] = []
  let low = Infinity, lowX = m.rest, lowAt = 0, high = -Infinity, highX = m.rest, highAt = 0, up = false, now = 0, seen = 0, total = 0
  const need = () => { const h = reps.filter(r => r.counted).slice(-5).map(r => r.height); return Math.max(o.rise, h.length > 1 ? o.usual * Math.min(1, median(h)) : 0) }
  const restart = (t: number, x: number[]) => { low = high = now; lowX = highX = x; lowAt = highAt = t; up = false }
  const finish = () => {
    const height = high - low, move = sub(highX, lowX), alike = dot(move, way) / (Math.hypot(...move) * len || 1)
    const why = alike < o.alike ? 'different' as const : height < need() ? 'small' as const : undefined
    if (highAt - lowAt >= o.minMs / 2) reps.push({ t: highAt, height, counted: !why, why })
  }
  return {
    reps, get n() { return reps.filter(r => r.counted).length }, get now() { return now }, get seen() { return total ? seen / total : 0 },
    push(f: Frame) {
      total++
      const raw = f.p && shape(f.p, m.use, m)
      if (!raw) return
      seen++; recent.push({ t: f.t, x: raw }); while (recent[0].t < f.t - SMOOTH) recent.shift()
      const x = middle(recent.map(r => r.x))
      now = dot(sub(x, m.rest), way) / len ** 2
      if (now < low && !up) { restart(f.t, x); return }
      if (now > high) { high = now; highX = x; highAt = f.t; if (high - low > 0.2) up = true }
      // Back down most of the way: that was one try, big enough or not. Lifting the hands into place first can make a rise longer than the exercise.
      if (up && high - now > 0.65 * Math.min(1, high - low)) { finish(); restart(f.t, x) }
    },
    /** Counts a repeat still in the air when time runs out. */
    end() { if (up && high - low >= need()) finish(); up = false },
  }
}
export function count(frames: Frame[], m: Move, o = LIMITS) {
  const c = counter(m, o)
  frames.forEach(f => c.push(f)); c.end()
  return c
}

/** True when hands, feet, shoulders and hips have all stayed within a few centimetres for the last `ms`. */
export function still(frames: Frame[], ms: number, room = 0.08) {
  const end = frames.at(-1)?.t ?? 0, last = frames.filter(f => f.p && f.t > end - ms)
  if (last.length < 5 || end - frames[0].t < ms) return false
  return [11, 12, 15, 16, 23, 24, 27, 28].every(i => {
    const on = last.map(f => f.p![i]).filter(q => q[3] >= VISIBLE)
    return on.length < last.length / 2 || [0, 1].every(k => { const v = on.map(q => q[k]); return quantile(v, 0.95) - quantile(v, 0.05) < room })
  })
}
/** Bones of the exercise that the camera cannot see now. */
export const hidden = (p: Point[] | null, m: Move): Bone[] => m.use.filter((b, i) => travel(m, i) > 0.2 && (!p || !shape(p, [b])))
/** How big a movement is: the small ones are the ones the counter misses most often. */
export const size = (m: Move) => Math.hypot(...sub(m.top, m.rest))
