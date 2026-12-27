// Body points in, stands out. No camera code here, so recorded runs can test it.
export type Point = [x: number, y: number, visible: number]
/** One moment: milliseconds since recording began, and 33 MediaPipe points in units of image height. */
export type Frame = { t: number; p: Point[] | null }
export type Reason = 'half' | 'hands'
export type Attempt = { t: number; height: number; counted: boolean; reason?: Reason }
export type Calibration = { sit: number; stand: number; torso: number }
export type Tally = { stands: number; attempts: Attempt[]; seen: number; longestGap: number; ok: boolean }

const L = { shoulder: 11, elbow: 13, wrist: 15, hip: 23 }, R = { shoulder: 12, elbow: 14, wrist: 16, hip: 24 }
const VISIBLE = 0.5
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
const quantile = (a: number[], q: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]

/** Shoulder, hip and wrist from whichever side the camera sees best. Null when it cannot see both shoulder and hip. */
function body(f: Frame) {
  if (!f.p) return null
  const p = f.p, score = (s: typeof L) => Math.min(p[s.shoulder][2], p[s.hip][2])
  const s = score(L) >= score(R) ? L : R
  if (score(s) < VISIBLE) return null
  if (p[s.shoulder][1] >= p[s.hip][1]) return null // the model sometimes draws a person upside down for a moment
  const wrists = [L, R].filter(k => p[k.wrist][2] >= VISIBLE).map(k => p[k.wrist][1])
  return { shoulder: p[s.shoulder], hip: p[s.hip], wrist: wrists.length ? Math.max(...wrists) : null }
}
const torsoOf = (b: NonNullable<ReturnType<typeof body>>) => Math.hypot(b.shoulder[0] - b.hip[0], b.shoulder[1] - b.hip[1])
const rise = (b: NonNullable<ReturnType<typeof body>>) => -b.hip[1] // image y grows downwards

/** Learns this person's sitting and standing height from one practice stand. Null if there was no clear stand. */
export function calibrate(frames: Frame[]): Calibration | null {
  const seen = frames.map(body).filter(b => b !== null)
  if (seen.length < 15) return null
  const h = seen.map(rise), torso = median(seen.map(torsoOf))
  const sit = quantile(h, 0.1), stand = quantile(h, 0.9)
  // Hips rise by most of a thigh's length. Less than this is a fidget, not a stand.
  return stand - sit > 0.35 * torso ? { sit, stand, torso } : null
}

const DOWN = 0.25, UP = 0.8, TRY = 0.4
/** `start` and `end` bound the 30 seconds. A stand past halfway when time runs out counts, as in the CDC test. */
export function count(frames: Frame[], c: Calibration, start: number, end: number): Tally {
  const attempts: Attempt[] = []
  const recent: number[] = []
  let peak = 0, peakAt = 0, low = true, handsLow = 0, rising = 0, seen = 0, total = 0, lastSeen = start, longestGap = 0
  const close = (t: number, over: boolean) => {
    if (peak >= TRY) {
      const full = peak >= UP || (over && peak > 0.5)
      const hands = rising >= 3 && handsLow / rising > 0.6
      const reason: Reason | undefined = !full ? 'half' : hands ? 'hands' : undefined
      attempts.push({ t: peakAt || t, height: Math.round(peak * 100) / 100, counted: !reason, reason })
    }
    peak = 0; peakAt = 0; handsLow = 0; rising = 0; low = true
  }
  for (const f of frames) {
    if (f.t < start || f.t > end) continue
    total++
    const b = body(f)
    if (!b) continue
    const now = (rise(b) - c.sit) / (c.stand - c.sit), size = torsoOf(b) / c.torso
    if (now > 1.4 || now < -0.6 || size < 0.5 || size > 1.6) continue // not a pose this person can be in
    seen++; longestGap = Math.max(longestGap, f.t - lastSeen); lastSeen = f.t
    recent.push(now); if (recent.length > 3) recent.shift()
    const h = median(recent) // one bad frame must not make or break a stand
    if (h < DOWN) { if (!low) close(f.t, false); continue }
    low = false
    if (h > peak) {
      peak = h; peakAt = f.t
      // Pushing off happens early in the rise: a wrist near hip level instead of on the chest.
      if (h < 0.7 && b.wrist !== null) { rising++; if (b.wrist > b.hip[1] - 0.3 * c.torso) handsLow++ }
    }
  }
  if (!low) close(end, true)
  longestGap = Math.max(longestGap, end - lastSeen)
  const share = total ? seen / total : 0
  return { stands: attempts.filter(a => a.counted).length, attempts, seen: share, longestGap, ok: share >= 0.85 && longestGap <= 1000 }
}
