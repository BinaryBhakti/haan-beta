// Makes src/starters.json and src/demo.json from Clemente et al. 2023 (CC BY 4.0, https://zenodo.org/records/10408307).
// For each starter, the teacher whose lesson counts the most other people correctly. DATA=<folder> node scripts/starters.mjs
import { writeFileSync } from 'node:fs'
import { load, reference, EYE, NAMES } from './accuracy/data.mjs'
import { count, learn } from '../src/lib/move.ts'
const P = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32]
const pack = f => P.flatMap(i => (f.p[i][3] ? f.p[i].slice(0, 3).map(v => Math.round(v * 100)) : [999, 999, 999]))
const people = [1, 2, 3, 4, 5, 6, 7, 8], FIX = { 84: 18, 82: 14 }
const lessonOf = (s, e) => { const f = load(s, e), r = reference(f, e); return f.slice(Math.max(0, r[0][0] - 25), r[2][1] + 25) }
const out = [['Small squats', 'हल्की बैठक', 6, 10], ['Raise the right arm sideways', 'दायाँ हाथ बगल से उठाएँ', 2, 10], ['Straighten the right knee, sitting', 'बैठकर दायाँ घुटना सीधा करें', 8, 10], ['March on the spot', 'एक जगह कदमताल', 7, 10]].map(([name, hi, e, target]) => {
  let best
  for (const s of people) { if (!load(s, e)) continue
    const l = lessonOf(s, e), m = learn(l), c = m && count(l, m); if (!m || c.n !== 3) continue
    const off = people.filter(o => o !== s && load(o, e)).map(o => Math.abs(count(load(o, e), m).n - (EYE[NAMES[e]]?.[o - 1] ?? FIX[`${e}${o}`] ?? reference(load(o, e), e).length)))
    const score = off.filter(x => x <= 1).length * 100 - off.reduce((a, b) => a + b, 0)
    if (!best || score > best.score) { const r = c.reps.filter(x => x.counted), loop = l.filter(f => f.t >= r[0].t && f.t <= r[1].t); best = { score, s, right: `${off.filter(x => x <= 1).length}/${off.length}`, item: { name, hi, target, move: { ...m, rest: m.rest.map(v => +v.toFixed(3)), top: m.top.map(v => +v.toFixed(3)) }, figure: loop.filter((_, i) => i % 4 === 0).map(pack) } } } }
  console.log(name, 'teacher', best.s, 'other people right', best.right, 'watching', best.item.move.main); return best.item })
writeFileSync('src/starters.json', JSON.stringify(out))
const rows = f => f.filter((_, i) => i % 2 === 0).map(x => [Math.round(x.t - f[0].t), ...pack(x)])
const demo = [['Squat', 'बैठक', 6, 1, 2, 7], ['Raise the arm', 'हाथ उठाना', 2, 1, 6, 7]].map(([name, hi, e, a, b, target]) => { const f = load(b, e), r = reference(f, e); return { name, hi, target, lesson: rows(lessonOf(a, e)), other: rows(f.slice(Math.max(0, r[0][0] - 30), r[target - 1][1] + 25)) } })
writeFileSync('src/demo.json', JSON.stringify(demo))
