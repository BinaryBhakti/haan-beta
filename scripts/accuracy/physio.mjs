// Learn each exercise from one person, count it on another. DATA=<folder> node scripts/accuracy/physio.mjs people=1234
// Clemente et al. 2023, CC BY 4.0, https://zenodo.org/records/10408307. Settings were tuned on people 1-4.
import { load, reference, angle, EYE, NAMES } from './data.mjs'
import { learn, count, LIMITS } from '../../src/lib/move.ts'
const arg = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')))
const people = (arg.people ?? '1234').split('').map(Number), o = { ...LIMITS, ...JSON.parse(arg.o ?? '{}') }
const FIX = { SKF: { 4: 18, 2: 14 } }
let good = 0, all = 0, cross = 0, crossAll = 0, learned = 0, teach = 0
const bad = new Set(), mix = {}; let g2 = 0, a2 = 0; const mixx = {}, rec = {}, moves = {}
for (let e = 1; e <= 8; e++) for (const s of people) { const f = load(s, e); if (!f) continue; rec[`${s}${e}`] = { f, n: EYE[NAMES[e]]?.[s - 1] ?? FIX[NAMES[e]]?.[s] ?? reference(f, e).length }
  // The lesson: from just before the first repeat to just after the third, as in the app.
  const r = reference(f, e), gap = 25; const a = Math.max(0, r[0][0] - gap), b = Math.min(f.length, r[2][1] + gap); moves[`${s}${e}`] = learn(f.slice(a, b), 3); teach++
  const m = moves[`${s}${e}`], n = m && count(f.slice(a, b), m, o).n; if (n === 3) learned++; else bad.add(`${s}${e}`); if (arg.v) console.log(NAMES[e], 'teacher', s, m && m.main, 'lesson counted', n) }
for (let e = 1; e <= 8; e++) { const row = []
  for (const a of people) for (const b of people) { const m = moves[`${a}${e}`], r = rec[`${b}${e}`]; if (!r || !rec[`${a}${e}`]) continue; const c = m ? count(r.f, m, o) : { n: -9, reps: [] }; all++; const ok = Math.abs(c.n - r.n) <= 1; if (!bad.has(`${a}${e}`)) { a2++; if (ok) g2++ } if (ok) good++; const no = c.reps.filter(q => !q.counted); row.push(`${a}>${b}:${c.n}/${r.n}${ok ? '' : `*(${no.filter(q => q.why === 'small').length}s,${no.filter(q => q.why === 'different').length}d)`}`) }
  let x = 0, xn = 0; for (const a of people) for (const b of people) for (let g = 1; g <= 8; g++) if (g !== e && moves[`${a}${e}`] && rec[`${b}${g}`]) { const n = count(rec[`${b}${g}`].f, moves[`${a}${e}`], o).n; crossAll++; if (n > 1) { cross++; x++; const k = NAMES[e] + '<-' + NAMES[g]; mix[k] = (mix[k] ?? 0) + 1 } xn++ }
  console.log(NAMES[e].padEnd(4), row.join(' '), '| wrong exercise counted', x, '/', xn) }
console.log(`lesson=3: ${learned}/${teach}  within 1: ${good}/${all} = ${(good / all * 100).toFixed(0)}%  wrong exercise counted: ${cross}/${crossAll}  accepted lessons only: ${g2}/${a2} = ${(g2 / a2 * 100).toFixed(0)}%`)

if (arg.mix) console.log(mix)
