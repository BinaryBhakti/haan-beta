import { useEffect, useMemo, useRef } from 'react'
import type { Bone, Frame, Point } from './move.ts'

/** The body points a stick figure needs, kept as whole centimetres. 999 means the camera could not see it. */
const POINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32]
const HIDDEN = 999
export const pack = (p: Point[]): number[] => POINTS.flatMap(i => (p[i][3] < 0.4 ? [HIDDEN, HIDDEN, HIDDEN] : p[i].slice(0, 3).map(v => Math.round(v * 100))))
/** Thins a recording to `fps` pictures a second. */
export function thin(frames: Frame[], fps: number, max = Infinity): number[][] {
  const out: number[][] = []; let next = -Infinity
  for (const f of frames) if (f.p && f.t >= next && out.length < max) { out.push(pack(f.p)); next = f.t + 1000 / fps - 5 }
  return out
}
const LINES: [number, number, Bone][] = [[1, 2, 'back'], [1, 7, 'back'], [2, 8, 'back'], [7, 8, 'back'], [1, 3, 'leftUpperArm'], [3, 5, 'leftForearm'], [2, 4, 'rightUpperArm'], [4, 6, 'rightForearm'],
  [7, 9, 'leftThigh'], [9, 11, 'leftShin'], [8, 10, 'rightThigh'], [10, 12, 'rightShin'], [11, 13, 'leftFoot'], [12, 14, 'rightFoot']]

type XY = [number, number] | null
/** Turned a little to the side, so movements towards the camera can be seen too, and standing on the floor. */
function flat(f: number[]): XY[] {
  const at = POINTS.map((_, i): XY => (f[i * 3] === HIDDEN || f[i * 3] === undefined ? null : [f[i * 3] * 0.94 + f[i * 3 + 2] * 0.34, f[i * 3 + 1]]))
  const floor = Math.max(...at.map(p => p?.[1] ?? -Infinity))
  return at.map(p => p && [p[0], p[1] - floor])
}

export function Figure({ frames, ms = 160, hot = [], label, once = false }: { frames: number[][]; ms?: number; hot?: Bone[]; label: string; once?: boolean }) {
  const poses = useMemo(() => frames.map(flat), [frames]), svg = useRef<SVGSVGElement>(null)
  const box = useMemo(() => {
    const all = poses.flat().filter(p => p !== null), xs = all.map(p => p[0]), top = Math.min(...all.map(p => p[1]))
    const l = Math.min(...xs) - 14, r = Math.max(...xs) + 14
    return all.length ? `${l} ${top - 32} ${r - l} ${-top + 40}` : '0 0 100 100'
  }, [poses])
  useEffect(() => {
    if (!svg.current || !poses.length) return
    const lines = [...svg.current.querySelectorAll('line')], head = svg.current.querySelector('circle')!
    const set = (k: number) => {
      const a = poses[Math.floor(k) % poses.length], b = poses[(Math.floor(k) + 1) % poses.length], m = k % 1
      const p = a.map((q, i): XY => (q && b[i] ? [q[0] + (b[i]![0] - q[0]) * m, q[1] + (b[i]![1] - q[1]) * m] : q))
      LINES.forEach(([i, j], n) => {
        const u = p[i], v = p[j]; lines[n].style.display = u && v ? '' : 'none'
        if (u && v) { lines[n].setAttribute('x1', `${u[0]}`); lines[n].setAttribute('y1', `${u[1]}`); lines[n].setAttribute('x2', `${v[0]}`); lines[n].setAttribute('y2', `${v[1]}`) }
      })
      if (p[1] && p[2]) { const x = (p[1][0] + p[2][0]) / 2, y = Math.min(p[1][1], p[2][1]) - 20; head.setAttribute('cx', `${p[0] ? (x + p[0][0]) / 2 : x}`); head.setAttribute('cy', `${y}`) }
    }
    // People who ask for less motion get slow still pictures of the movement instead of an animation.
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now(); let id = 0
    const draw = () => {
      const k = (performance.now() - t0) / ms
      if (once && k >= poses.length - 1) { set(poses.length - 1); return }
      set(calm ? Math.floor(k / 8) * Math.max(1, poses.length >> 1) : k)
      id = requestAnimationFrame(draw)
    }
    draw(); return () => cancelAnimationFrame(id)
  }, [poses, ms, once])
  return <svg ref={svg} className="figure" viewBox={box} role="img" aria-label={label}>
    {LINES.map(([, , b], i) => <line key={i} className={hot.includes(b) ? 'hot' : ''} />)}<circle r="11" />
  </svg>
}
/** Stored rows of time and packed points, back to moments the counter can read. */
export const unpack = (rows: number[][]): Frame[] => rows.map(([t, ...v]) => {
  const p: Point[] = Array.from({ length: 33 }, () => [0, 0, 0, 0])
  POINTS.forEach((id, i) => { if (v[i * 3] !== HIDDEN) p[id] = [v[i * 3] / 100, v[i * 3 + 1] / 100, v[i * 3 + 2] / 100, 1] })
  return { t, p }
})
