import { readFileSync } from 'node:fs'
const D = process.env.DATA + '/3D-HPE-dataset/data_pos_mediapipe/'
export const NAMES = ['', 'SF', 'SA', 'EF', 'SP', 'HA', 'SQ', 'MCH', 'SKF']
// Read by eye from the drawings, before the counter existed. March = lifts of one leg.
export const EYE = { SF: [13, 12, 11, 14, null, 10, 12, 12], SA: [12, 16, 16, 14, 14, 14, 15, 15], EF: [9, 10, 10, 11, 11, 7, 10, 15], SP: [17, 14, 14, 15, 13, 14, 14, 15],
  HA: [14, 14, 13, 11, 14, 12, 14, 16], SQ: [13, 14, 8, 18, 21, 20, 16, 15], MCH: null, SKF: null }
const IDS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
export function load(sub, e) {
  let s; try { s = readFileSync(`${D}${sub}${e}.txt`, 'utf8') } catch { return null }
  return s.trim().split('\n').map(l => { const r = l.trim().split(/\s+/).map(Number), p = Array.from({ length: 33 }, () => [0, 0, 0, 0]); IDS.forEach((id, i) => { p[id] = [r[1 + i * 3], r[2 + i * 3], r[3 + i * 3], 1] }); return { t: r[0] * 1000 / 30, p } })
}
// Reference: the researchers' own joint for each exercise, right side. Peaks at least 45% of the usual size, back to 45%.
const J = [null, [24, 12, 14], [24, 12, 14], [12, 14, 16], [24, 12, 14], [12, 24, 26], [24, 26, 28], [12, 24, 26], [24, 26, 28]]
export function angle(f, e) { const [a, b, c] = J[e].map(i => f.p[i]), u = [0, 1, 2].map(k => a[k] - b[k]), w = [0, 1, 2].map(k => c[k] - b[k]); return Math.acos(Math.max(-1, Math.min(1, u.reduce((s, x, k) => s + x * w[k], 0) / Math.hypot(...u) / Math.hypot(...w)))) * 57.3 }
export function reference(fr, e) {
  let v = fr.map(f => angle(f, e)); v = v.map((_, i) => { const w = v.slice(Math.max(0, i - 4), i + 5).sort((a, b) => a - b); return w[w.length >> 1] })
  if (e === 3 || e >= 5 && e <= 7) v = v.map(x => 180 - x)
  const s = [...v].sort((a, b) => a - b), lo = s[Math.floor(s.length * .15)], hi = s[Math.floor(s.length * .9)]
  const out = []; let on = -1
  v.forEach((x, i) => { const h = (x - lo) / (hi - lo); if (on < 0 && h > .6) on = i; else if (on >= 0 && h < .45) { if (i - on > 6) out.push([on, i]); on = -1 } }); if (on >= 0) out.push([on, v.length - 1])
  return out
}
