import { PoseLandmarker } from '@mediapipe/tasks-vision'
import type { Point } from './move.ts'
import loader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasm from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

const MODEL = '/pose/pose_landmarker_lite.task', files = [wasm, MODEL], realFetch = window.fetch.bind(window)
const kept = new Map<string, Promise<ArrayBuffer>>(), got = new Map<string, number>(), watchers = new Set<(share: number) => void>()
/** The host does not compress these two files, so the build adds packed copies: 9 MB to download instead of 20. */
async function load(url: string) {
  const packed = import.meta.env.PROD && 'DecompressionStream' in window, res = await realFetch(packed ? `${url}.packed` : url)
  if (!res.ok || !res.body) throw new Error('tracker')
  const total = Number(res.headers.get('content-length')) || 1; let seen = 0
  const counted = res.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({ transform(part, out) {
    seen += part.length; got.set(url, Math.min(1, seen / total)); out.enqueue(part)
    const share = files.reduce((s, f) => s + (got.get(f) ?? 0), 0) / files.length; watchers.forEach(w => w(share))
  } }))
  return new Response(packed ? counted.pipeThrough(new DecompressionStream('gzip')) : counted).arrayBuffer()
}
const file = (url: string) => {
  let p = kept.get(url); if (!p) { p = load(url); kept.set(url, p); p.catch(() => { kept.delete(url); got.delete(url) }) }
  return p
}
/** Starts the download early, while the person is still reading. */
export const warm = () => { files.forEach(f => void file(f).catch(() => {})) }
export const onLoading = (w: (share: number) => void) => { watchers.add(w); return () => { watchers.delete(w) } }

// MediaPipe reports speed and use to Google and has no setting to turn that off. Nothing about anyone's exercise
// goes to a third party, so the request is answered here. The page's security policy would block it as well.
window.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input)
  if (/^https:\/\/[^/]*\.googleapis\.com\//.test(url)) return new Response()
  const own = files.find(f => new URL(f, location.href).href === new URL(url, location.href).href)
  return own ? new Response(await file(own), { headers: { 'content-type': own === wasm ? 'application/wasm' : 'application/octet-stream' } }) : realFetch(input, init)
}

export type Dot = [x: number, y: number, visible: number]
/** Everything loads from our own site. The camera picture goes no further than this function. */
export async function openPose() {
  const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions({ wasmLoaderPath: loader, wasmBinaryPath: wasm },
    { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1 })
  const model = await make('GPU').catch(() => make('CPU'))
  return {
    /** The body in metres, for counting, and the same points on the picture from 0 to 1, for drawing. */
    read(video: HTMLVideoElement, now: number): { body: Point[] | null; dots: Dot[] } {
      const r = model.detectForVideo(video, now), w = r.worldLandmarks[0], s = r.landmarks[0]
      return { body: w ? w.map(q => [q.x, q.y, q.z, q.visibility ?? 0]) : null, dots: s ? s.map(q => [q.x, q.y, q.visibility ?? 0]) : [] }
    },
    close: () => model.close(),
  }
}
