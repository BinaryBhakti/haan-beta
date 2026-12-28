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

/** How thick each part of the body is drawn, in centimetres. */
const THICK: Record<string, number> = { UpperArm: 9, Forearm: 7.5, Thigh: 14, Shin: 10.5, Foot: 7 }
const LIMBS = LINES.filter(([, , b]) => b !== 'back').map(([i, j, bone]) => ({ i, j, bone, w: THICK[bone.replace(/left|right/, '')] }))
const SIDE = { left: [1, 3, 7, 9], right: [2, 4, 8, 10] }
/** A person with a solid body: the side further from the viewer is paler, and a dotted line shows the path of the part to move. */
export function Figure({ frames, ms = 160, hot = [], label, once = false }: { frames: number[][]; ms?: number; hot?: Bone[]; label: string; once?: boolean }) {
  const poses = useMemo(() => frames.map(flat), [frames]), svg = useRef<SVGSVGElement>(null)
  const box = useMemo(() => {
    const all = poses.flat().filter(p => p !== null), xs = all.map(p => p[0]), top = Math.min(...all.map(p => p[1])), l = Math.min(...xs) - 18, r = Math.max(...xs) + 18, feet = poses.flatMap(p => [p[11], p[12]].flatMap(q => (q ? [q[0]] : [])))
    return all.length ? { view: `${l} ${top - 36} ${r - l} ${-top + 48}`, x: feet.reduce((q, x) => q + x, 0) / (feet.length || 1) || (l + r) / 2, r: Math.min(40, (r - l) / 2 - 4) } : { view: '0 0 100 100', x: 50, r: 0 }
  }, [poses])
  const limbs = useMemo(() => {
    const depth = (at: number[]) => frames.reduce((s, f) => s + at.reduce((q, k) => q + (f[k * 3] === HIDDEN ? 0 : f[k * 3 + 2] * 0.94 - f[k * 3] * 0.34), 0), 0)
    const far = depth(SIDE.left) > depth(SIDE.right) ? 'left' : 'right'
    return LIMBS.map(l => ({ ...l, far: l.bone.startsWith(far) })).sort((a, b) => +b.far - +a.far)
  }, [frames])
  const path = useMemo(() => {
    const l = once || hot.length !== 1 || poses.length > 45 ? undefined : LIMBS.find(q => q.bone === hot[0]), at = l ? poses.flatMap(p => (p[l.j] ? [p[l.j]!] : [])) : []
    return at.length > 3 ? `M${at.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}` : ''
  }, [poses, hot[0], once])
  useEffect(() => {
    if (!svg.current || !poses.length) return
    const parts = [...svg.current.querySelectorAll('g[data-limb]')].map(g => [...g.children]), body = svg.current.querySelector('polygon')!, head = svg.current.querySelector('circle')!, neck = svg.current.querySelector('line.neck')!
    const place = (e: Element, a: number[], b: number[]) => { e.setAttribute('x1', `${a[0]}`); e.setAttribute('y1', `${a[1]}`); e.setAttribute('x2', `${b[0]}`); e.setAttribute('y2', `${b[1]}`) }
    const set = (k: number) => {
      const a = poses[Math.floor(k) % poses.length], b = poses[(Math.floor(k) + 1) % poses.length], m = k % 1
      const p = a.map((q, i): XY => (q && b[i] ? [q[0] + (b[i]![0] - q[0]) * m, q[1] + (b[i]![1] - q[1]) * m] : q))
      limbs.forEach(({ i, j }, n) => { const u = p[i], v = p[j]; for (const e of parts[n]) { (e as SVGElement).style.display = u && v ? '' : 'none'; if (u && v) place(e, u, v) } })
      const trunk = [p[1], p[2], p[8], p[7]].filter(q => q !== null); body.setAttribute('points', trunk.map(q => q.join()).join(' '))
      if (p[1] && p[2]) { const mid = [(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2], x = p[0] ? (mid[0] + p[0][0]) / 2 : mid[0], y = Math.min(p[1][1], p[2][1]) - 22; head.setAttribute('cx', `${x}`); head.setAttribute('cy', `${y}`); place(neck, mid, [x, y]) }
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
  }, [poses, ms, once, limbs])
  const limb = (l: (typeof limbs)[number]) => <g key={l.bone} data-limb={l.far ? 'far' : 'near'} className={hot.includes(l.bone) ? 'hot' : ''}><line className="edge" strokeWidth={l.w + 3} /><line strokeWidth={l.w} /></g>
  return <svg ref={svg} className="figure" viewBox={box.view} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
    <ellipse className="ground" cx={box.x} cy="4" rx={box.r} ry="5" />
    {limbs.filter(l => l.far).map(limb)}<line className="neck" strokeWidth="8" /><polygon strokeWidth="11" /><circle r="11.5" />{limbs.filter(l => !l.far).map(limb)}
    {path && <path d={path} />}
  </svg>
}
/** Stored rows of time and packed points, back to moments the counter can read. */
export const unpack = (rows: number[][]): Frame[] => rows.map(([t, ...v]) => {
  const p: Point[] = Array.from({ length: 33 }, () => [0, 0, 0, 0])
  POINTS.forEach((id, i) => { if (v[i * 3] !== HIDDEN) p[id] = [v[i * 3] / 100, v[i * 3 + 1] / 100, v[i * 3 + 2] / 100, 1] })
  return { t, p }
})
