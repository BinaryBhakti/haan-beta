// The 30-second chair stand test. Nobody teaches this one: sitting is however this person sits, standing is straight thighs.
import { median, type Frame, type Move } from './move.ts'
import type { Item } from './plan.ts'

export const SECONDS = 30
export type Who = { sex: 'man' | 'woman'; age: 'under' | '60' | '66' | '71' }
/** Lowest usual score for healthy older Indians (the 25th percentile): Gunasekaran et al. 2016, AIIMS New Delhi, PubMed 27552583. */
const USUAL = { man: { under: 0, 60: 10, 66: 9, 71: 8 }, woman: { under: 0, 60: 8, 66: 8, 71: 7 } }
/** 0 means there is no published score to compare with. */
export const usual = (w: Who) => USUAL[w.sex][w.age]

/** Built from the last second of sitting still. From the side one leg hides the other, so one clearly seen thigh is enough. Null when not sitting. */
export function chairMove(frames: Frame[]): Move | null {
  const end = frames.at(-1)?.t ?? 0, last = frames.flatMap(f => (f.p && f.t > end - 1000 ? [f.p] : [])), rest: number[] = [], use: Move['use'] = []
  if (last.length < 5) return null
  for (const [bone, hip, knee] of [['leftThigh', 23, 25], ['rightThigh', 24, 26]] as const) {
    const clear = last.filter(p => p[hip][3] >= 0.5 && p[knee][3] >= 0.5)
    if (clear.length < last.length * 0.8) continue
    const d = [0, 1, 2].map(k => median(clear.map(p => p[knee][k] - p[hip][k]))), n = Math.hypot(...d) || 1
    if (d[1] / n > 0.8) return null // the thigh points down: standing. On a tall chair it slopes to about 0.7
    rest.push(...d.map(v => v / n)); use.push(bone)
  }
  return use.length ? { rest, top: use.flatMap(() => [0, 1, 0]), use, main: use[0], ms: 2500 } : null
}
/** Until the person sits still, only used to know which body parts must be in view. */
export const chairItem = (name: string, w: Who): Item => ({ name, target: usual(w), figure: [], move: { rest: [0, 0, -1, 0, 0, -1], top: [0, 1, 0, 0, 1, 0], use: ['leftThigh', 'rightThigh'], main: 'leftThigh', ms: 2500 } })
