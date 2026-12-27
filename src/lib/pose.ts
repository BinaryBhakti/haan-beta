import { PoseLandmarker } from '@mediapipe/tasks-vision'
import type { Point } from './move.ts'
import loader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasm from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

// MediaPipe reports speed and use to Google and has no setting to turn that off. Nothing about anyone's exercise
// goes to a third party, so the request is answered here. The page's security policy would block it as well.
const realFetch = window.fetch.bind(window)
window.fetch = (input, init) => (/^https:\/\/[^/]*\.googleapis\.com\//.test(input instanceof Request ? input.url : String(input)) ? Promise.resolve(new Response()) : realFetch(input, init))

export type Dot = [x: number, y: number, visible: number]
/** Everything loads from our own site. The camera picture goes no further than this function. */
export async function openPose() {
  const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions({ wasmLoaderPath: loader, wasmBinaryPath: wasm },
    { baseOptions: { modelAssetPath: '/pose/pose_landmarker_lite.task', delegate }, runningMode: 'VIDEO', numPoses: 1 })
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
