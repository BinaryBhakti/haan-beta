// Healthy people teach, patients and others are counted. DATA=<folder> node scripts/accuracy/patients.mjs 0,1
// IntelliRehabDS, Miron et al. 2021, CC BY 4.0, https://zenodo.org/records/4610859. Separate clips are joined, so jumps remain.
import { readFileSync, readdirSync } from 'node:fs'
import { learn, count } from '../../src/lib/move.ts'
const R = process.env.DATA + '/SkeletonData/RawData/'
const NAMES = ['elbow bend L', 'elbow bend R', 'arm forward L', 'arm forward R', 'arm sideways L', 'arm sideways R', 'both arms up', 'side tap L', 'side tap R']
const ID = { Head: 0, ShoulderLeft: 11, ShoulderRight: 12, ElbowLeft: 13, ElbowRight: 14, WristLeft: 15, WristRight: 16, HipLeft: 23, HipRight: 24, KneeLeft: 25, KneeRight: 26, AnkleLeft: 27, AnkleRight: 28, FootLeft: 31, FootRight: 32 }
const files = readdirSync(R).filter(f => f.endsWith('.txt')).map(f => { const [who, day, g, rep, label, pos] = f.replace('.txt', '').split('_'); return { f, who, g: +g, rep: +rep, label, pos } })
const read = f => readFileSync(R + f, 'utf8').split('\n').slice(1).filter(l => l.includes('(')).map(l => { const p = Array.from({ length: 33 }, () => [0, 0, 0, 0])
  for (const m of l.matchAll(/\((\w+),(\w+),([^)]+)\)/g)) if (m[1] in ID) { const [x, y, z] = m[3].split(',').map(Number); p[ID[m[1]]] = [x, -y, z, m[2] === 'NotTracked' ? 0 : 1] } return p })
const only = process.argv[2]?.split(',').map(Number) ?? [0, 1, 2, 3, 4, 5, 6, 7, 8]
const join = list => { const out = []; for (const x of list) for (const p of read(x.f)) out.push({ t: out.length * 1000 / 30, p }); return out }
for (const g of only) {
  const of = (who, label, pos) => files.filter(x => x.who === who && x.g === g && x.label === label && (!pos || x.pos === pos)).sort((a, b) => a.rep - b.rep)
  const everyone = [...new Set(files.map(x => x.who))], healthy = everyone.filter(w => !w.startsWith('2'))
  const seqs = everyone.map(w => { const l = of(w, '1').slice(0, 10); return { w, n: l.length, f: join(l) } }).filter(s => s.n >= 3)
  let tried = 0, ok = 0, hit = [0, 0], all = [0, 0], reps = [0, 0], got = [0, 0]
  for (const t of healthy.slice(0, 8)) { const l = of(t, '1', 'stand').slice(0, 3); if (l.length < 3) continue; tried++
    const fr = join(l), m = learn(fr, 3); if (!m || count(fr, m).n !== 3) continue; ok++
    for (const s of seqs) { if (s.w === t) continue; const k = s.w.startsWith('2') ? 1 : 0, n = count(s.f, m).n; all[k]++; if (Math.abs(n - s.n) <= 1) hit[k]++; reps[k] += s.n; got[k] += Math.min(n, s.n) } }
  console.log(JSON.stringify({ g: NAMES[g], lessons: `${ok}/${tried}`, healthy: hit[0] + '/' + all[0], patients: hit[1] + '/' + all[1], repsHealthy: (got[0] / reps[0]).toFixed(2), repsPatients: (got[1] / reps[1]).toFixed(2) }))
}
